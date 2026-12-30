import assert from "node:assert/strict";
import { computeBackoffWithJitter } from "../src/server/leads/outbox";
import { normalizeTwentyPhone, splitFullName } from "../src/server/leads/twenty-crm";
import { mergeAttributionTouch, parseAttributionState, resolveContactAttribution } from "../src/lib/attribution/storage";
import { createConsentState, isConsentValidForVersion, parseConsentState } from "../src/lib/consent/types";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

test("N5: Attribution preserves long campaign fields without corrupting JSON", () => {
  const longCampaign = "spring_launch_" + "x".repeat(200);
  const res = mergeAttributionTouch(parseAttributionState(null), {
    path: "/services/crm-erp-integration",
    searchParams: new URLSearchParams(`utm_source=linkedin&utm_medium=paid&utm_campaign=${longCampaign}`),
    nowIso: "2026-12-30T01:00:00.000Z",
  });
  const encoded = JSON.stringify(res.state);
  const decoded = parseAttributionState(encoded);
  assert.equal(decoded.firstTouch?.utm_campaign.length, 120);
  assert.equal(decoded.firstTouch?.landingPage, "/services/crm-erp-integration");
  const resolved = resolveContactAttribution(decoded, { utm_source: "manual", sourcePage: "/contact" });
  assert.equal(resolved.utm_source, "manual");
  assert.equal(resolved.utm_medium, "paid");
});

test("N2/N8: Jittered backoff stays bounded within expected range", () => {
  const now = 1_700_000_000_000;
  const d = computeBackoffWithJitter(1, now, () => 9_000);
  assert.ok(d.getTime() >= now + 50_000 && d.getTime() <= now + 70_000);
});

test("N6/N7: Phone normalization & name splitting", () => {
  assert.equal(normalizeTwentyPhone("9876543210", "India"), "+919876543210");
  assert.deepEqual(splitFullName("Md Saddam"), { firstName: "Md", lastName: "Saddam" });
});

test("Consent schema version & immutability", () => {
  const c = createConsentState({ analytics: false, marketing: false }, "2026-12-30", "2026-12-30T00:00:00.000Z");
  assert.equal(c.necessary, true);
  assert.equal(isConsentValidForVersion(c, "2026-12-30"), true);
  assert.equal(isConsentValidForVersion(c, "2026-12-31"), false);
  assert.deepEqual(parseConsentState(JSON.stringify(c)), c);
});

console.log(`\n${passed} Phase 8.2 test groups PASSED.`);
