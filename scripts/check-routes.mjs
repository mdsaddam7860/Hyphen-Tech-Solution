// Crawls a running build. Usage: BASE=http://localhost:3000 npm run check:routes
// Add --preview when the server was built and started with PREVIEW_HELD=1.
const BASE = process.env.BASE ?? "http://localhost:3000";
const preview = process.argv.includes("--preview");

// Always unpublished.
const held = [
  "/blog", "/case-studies", "/india", "/services/web-ecommerce-development",
];
// Gated by approvals: each must be 200 when in the sitemap and 404 when not.
const gated = [
  "/privacy-policy", "/terms", "/refund-cancellation", "/cookie-policy", "/disclaimer", "/accessibility",
  "/services", "/platforms", "/integrations", "/platforms/zapier", "/integrations/hubspot", "/integrations/netsuite", "/integrations/hubspot-netsuite", "/integrations/servicem8-hubspot",
  ...["integration-engineering", "crm-erp-integration", "api-integration", "ipaas-implementation", "workflow-automation", "ai-automation", "ai-voice-agents", "custom-software-engineering", "erp-solutions", "web-development", "ecommerce-development", "ecommerce-management", "marketplace-management", "ui-ux-design", "website-maintenance", "digital-marketing", "seo", "paid-advertising", "social-media-marketing", "marketing-technology", "meta-pixel-capi", "analytics-tracking"].map((s) => `/services/${s}`),
];

const seen = new Map(); // path -> { status, from }
const anchors = []; // links with a #fragment
const ids = new Map(); // path -> Set of ids
const queue = [["/", "start"], ["/contact/thank-you", "start"]];

const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
for (const [, url] of sitemap.matchAll(/<loc>(.*?)<\/loc>/g)) queue.push([new URL(url).pathname, "sitemap"]);

while (queue.length) {
  const [path, from] = queue.shift();
  if (seen.has(path)) continue;
  const res = await fetch(BASE + path, { redirect: "manual" });
  seen.set(path, { status: res.status, from });
  if (!res.headers.get("content-type")?.includes("text/html")) continue;
  const html = (await res.text()).replace(/<script[\s\S]*?<\/script>/g, "");
  ids.set(path, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  for (const [, href] of html.matchAll(/<a\s[^>]*?href="([^"]*)"/g)) {
    const link = href.replaceAll("&amp;", "&");
    if (link.startsWith("#")) anchors.push([path, link.slice(1), path]);
    if (!link.startsWith("/") || link.startsWith("//")) continue;
    const url = new URL(link, BASE);
    if (url.hash) anchors.push([url.pathname, url.hash.slice(1), path]);
    queue.push([url.pathname, path]);
  }
}

const problems = [];
for (const [path, { status, from }] of seen) if (status !== 200) problems.push(`${status} ${path} (linked from ${from})`);
for (const [target, id, from] of anchors) if (id && ids.has(target) && !ids.get(target).has(id)) problems.push(`missing #${id} on ${target} (from ${from})`);
if (!preview) {
  const inSitemap = new Set([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, u]) => new URL(u).pathname));
  for (const path of [...held, ...gated.filter((p) => !inSitemap.has(p)), "/does-not-exist", "/services/does-not-exist"]) {
    const { status } = await fetch(BASE + path, { redirect: "manual" });
    if (status !== 404) problems.push(`expected 404, got ${status}: ${path}`);
  }
}

console.log([...seen].map(([p, s]) => `${s.status} ${p}`).sort((a, b) => a.slice(4).localeCompare(b.slice(4))).join("\n"));
console.log(`\n${seen.size} pages crawled, ${problems.length} problem(s)`);
if (problems.length) {
  console.log([...new Set(problems)].join("\n"));
  process.exit(1);
}
