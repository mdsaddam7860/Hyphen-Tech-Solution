// Compares two running servers: FILE_BASE (CONTENT_SOURCE=file) vs DB_BASE (CONTENT_SOURCE=db)
// Usage: FILE_BASE=http://127.0.0.1:3001 DB_BASE=http://127.0.0.1:3002 node scripts/check-db-parity.mjs
const FILE_BASE = process.env.FILE_BASE ?? "http://127.0.0.1:3001";
const DB_BASE = process.env.DB_BASE ?? "http://127.0.0.1:3002";

const LEAK_PATTERNS = [
  "in-house-or-contractor",
  "Owner decision, 29 December 2026",
  "Confirmation sheet, revision 11",
  "SEED_BASELINE",
  "wordingApproved",
  "finalApproval",
  "totpSecretEnc",
  "encryptedValue",
];

function extractMeta(html) {
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
  const desc = html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1] ?? "";
  const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/)?.[1] ?? "";
  const robots = html.match(/<meta\s+name="robots"\s+content="([^"]*)"/)?.[1] ?? "";
  return { title, desc, canonical, robots };
}

async function main() {
  const problems = [];
  const [fSm, dSm] = await Promise.all([
    fetch(`${FILE_BASE}/sitemap.xml`).then((r) => r.text()),
    fetch(`${DB_BASE}/sitemap.xml`).then((r) => r.text()),
  ]);
  const fUrls = [...fSm.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname).sort();
  const dUrls = [...dSm.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname).sort();
  if (JSON.stringify(fUrls) !== JSON.stringify(dUrls)) {
    problems.push(`Sitemap URL diff:\n  file (${fUrls.length}): ${fUrls.join(",")}\n  db   (${dUrls.length}): ${dUrls.join(",")}`);
  }

  const routesToCheck = [...new Set(["/", "/contact/thank-you", ...fUrls, ...dUrls, "/blog", "/case-studies", "/india", "/privacy-policy", "/services/erp-solutions", "/services/ai-automation", "/services/does-not-exist"])];

  for (const p of routesToCheck) {
    const [fr, dr] = await Promise.all([
      fetch(FILE_BASE + p, { redirect: "manual" }),
      fetch(DB_BASE + p, { redirect: "manual" }),
    ]);
    if (fr.status !== dr.status) problems.push(`Status mismatch on ${p}: file=${fr.status} db=${dr.status}`);
    if (fr.status === 200 && dr.status === 200) {
      const [fh, dh] = await Promise.all([fr.text(), dr.text()]);
      const fm = extractMeta(fh);
      const dm = extractMeta(dh);
      if (JSON.stringify(fm) !== JSON.stringify(dm)) {
        problems.push(`Meta mismatch on ${p}: file=${JSON.stringify(fm)} db=${JSON.stringify(dm)}`);
      }
      // Leak scan across FULL raw HTML + RSC flight payloads (do NOT strip <script>!)
      for (const pat of LEAK_PATTERNS) {
        if (dh.includes(pat)) problems.push(`LEAK detected on ${p} (db): matched "${pat}"`);
      }
    }
  }

  const [fRob, dRob] = await Promise.all([
    fetch(`${FILE_BASE}/robots.txt`).then((r) => r.text()),
    fetch(`${DB_BASE}/robots.txt`).then((r) => r.text()),
  ]);
  if (fRob !== dRob) problems.push("robots.txt differs between file and db modes.");

  console.log(`Checked ${routesToCheck.length} routes, sitemap URLs: file=${fUrls.length}, db=${dUrls.length}, problems=${problems.length}`);
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
