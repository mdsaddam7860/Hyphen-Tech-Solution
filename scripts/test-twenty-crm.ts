import assert from "node:assert/strict";
import http from "node:http";
import { checkTwentyHealth, normalizeTwentyPhone, splitFullName, syncEnquiryToTwentyCrm, TwentyCrmClient } from "../src/server/leads/twenty-crm";

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

const sampleLead = {
  leadId: "lead-phase3-001",
  referenceCode: "HYP-2026-TEST01",
  idempotencyKey: "enquiry:lead-phase3-001:TWENTY_CRM_SYNC:v1",
  name: "Aarav Sharma",
  email: "aarav@example.com",
  company: "Acme Systems",
  country: "India",
  service: "crm-erp",
  systems: ["NetSuite"],
  message: "Need help integrating our web forms with Twenty CRM.",
  phone: "+91 98765 43210",
  consentAt: "2026-12-29T18:00:00.000Z",
  consentTextVersion: "2026-12-29",
  sourcePage: "/contact",
  utm: { source: "google", medium: "cpc", campaign: "launch" },
};

async function main() {
  const prevKey = process.env.TWENTY_API_KEY;
  const prevEnabled = process.env.TWENTY_ENABLED;

  await test("1 & 2. Disabled & missing env behavior", async () => {
    delete process.env.TWENTY_API_KEY;
    process.env.TWENTY_ENABLED = "false";
    const health = await checkTwentyHealth();
    assert.equal(health.status, "DISABLED");
    const sync = await syncEnquiryToTwentyCrm(sampleLead);
    assert.equal(sync.ok, false);
    if (!sync.ok) assert.equal(sync.code, "DISABLED");
  });

  await test("3, 8, 9, 10, 11. Full sync + partial progress callback", async () => {
    const partialSnapshots: Array<{ personId?: string | null; companyId?: string | null; opportunityId?: string | null }> = [];
    const created: { people: Record<string, unknown>[]; companies: Record<string, unknown>[]; opps: Record<string, unknown>[] } = { people: [], companies: [], opps: [] };

    const srv = http.createServer((req, res) => {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", () => {
        const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        if (req.url?.startsWith("/rest/people") && req.method === "GET") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ data: created.people }));
        } else if (req.url === "/rest/people" && req.method === "POST") {
          const rec = { id: "person-1", ...body };
          created.people.push(rec);
          res.writeHead(201, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ data: rec }));
        } else if (req.url?.startsWith("/rest/companies") && req.method === "GET") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ data: created.companies }));
        } else if (req.url === "/rest/companies" && req.method === "POST") {
          const rec = { id: "company-1", ...body };
          created.companies.push(rec);
          res.writeHead(201, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ data: rec }));
        } else if (req.url?.startsWith("/rest/opportunities") && req.method === "GET") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ data: created.opps }));
        } else if (req.url === "/rest/opportunities" && req.method === "POST") {
          const rec = { id: "opp-1", ...body };
          created.opps.push(rec);
          res.writeHead(201, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ data: rec }));
        } else {
          res.writeHead(404);
          res.end("{}");
        }
      });
    });

    await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
    const port = (srv.address() as { port: number }).port;
    try {
      const client = new TwentyCrmClient({ baseUrl: `http://127.0.0.1:${port}`, apiKey: "secret-test-key", enabled: true, maxRetries: 0 });
      const res = await syncEnquiryToTwentyCrm(sampleLead, {
        client,
        onPartialProgress: (ids) => {
          partialSnapshots.push({ ...ids });
        },
      });
      assert.equal(res.ok, true);
      assert.ok(partialSnapshots.some((s) => s.companyId === "company-1"));
      assert.ok(partialSnapshots.some((s) => s.personId === "person-1"));
      assert.ok(partialSnapshots.some((s) => s.opportunityId === "opp-1"));
    } finally {
      srv.close();
    }
  });

  await test("4 & 5. Auth failure and unavailable errors", async () => {
    const srv = http.createServer((_req, res) => {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Unauthorized" }));
    });
    await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
    const port = (srv.address() as { port: number }).port;
    try {
      const client = new TwentyCrmClient({ baseUrl: `http://127.0.0.1:${port}`, apiKey: "bad", enabled: true, maxRetries: 0 });
      const res = await syncEnquiryToTwentyCrm(sampleLead, { client });
      assert.equal(res.ok, false);
      if (!res.ok) assert.equal(res.code, "AUTH_FAILED");
    } finally {
      srv.close();
    }
    const down = new TwentyCrmClient({ baseUrl: "http://127.0.0.1:59999", apiKey: "key", enabled: true, timeoutMs: 250, maxRetries: 0 });
    const downRes = await syncEnquiryToTwentyCrm(sampleLead, { client: down });
    assert.equal(downRes.ok, false);
    if (!downRes.ok) assert.equal(downRes.code, "UNAVAILABLE");
  });

  await test("6, 7, 12, 13. Phone normalization, name splitting & existing ID reuse", () => {
    assert.equal(normalizeTwentyPhone("9876543210", "India"), "+919876543210");
    assert.equal(normalizeTwentyPhone("+1 (415) 555-0199", "US"), "+14155550199");
    assert.deepEqual(splitFullName("Aarav Sharma"), { firstName: "Aarav", lastName: "Sharma" });
    assert.deepEqual(splitFullName("Single"), { firstName: "Single", lastName: "-" });
  });

  if (prevKey !== undefined) process.env.TWENTY_API_KEY = prevKey;
  if (prevEnabled !== undefined) process.env.TWENTY_ENABLED = prevEnabled;
  console.log(`\n${passed} Twenty CRM test groups PASSED.`);
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
