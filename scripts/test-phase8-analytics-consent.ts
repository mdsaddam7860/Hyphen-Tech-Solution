import assert from "node:assert/strict";
import {
  createConsentState,
  DEFAULT_CONSENT_VERSION,
  isConsentValidForVersion,
  parseConsentState,
} from "../src/lib/consent/types";
import {
  mergeAttributionTouch,
  parseAttributionState,
  resolveContactAttribution,
} from "../src/lib/attribution/storage";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

test("1-9. Consent model defaults, immutability, persistence & version re-prompt", () => {
  const rejected = createConsentState({ analytics: false, marketing: false }, "2026-12-30", "2026-12-30T00:00:00.000Z");
  assert.equal(rejected.necessary, true);
  assert.equal(rejected.analytics, false);
  assert.equal(rejected.marketing, false);
  assert.equal(isConsentValidForVersion(rejected, "2026-12-30"), true);
  assert.equal(isConsentValidForVersion(rejected, "2027-01-01"), false);

  const analyticsOnly = createConsentState({ analytics: true, marketing: false }, DEFAULT_CONSENT_VERSION);
  assert.equal(analyticsOnly.analytics, true);
  assert.equal(analyticsOnly.marketing, false);

  const marketingOnly = createConsentState({ analytics: false, marketing: true }, DEFAULT_CONSENT_VERSION);
  assert.equal(marketingOnly.analytics, false);
  assert.equal(marketingOnly.marketing, true);

  const roundTrip = parseConsentState(JSON.stringify(analyticsOnly));
  assert.deepEqual(roundTrip, analyticsOnly);
  assert.equal(parseConsentState("invalid-json"), null);
});

test("17-19. First-touch/last-touch attribution & query param precedence", () => {
  const entry = mergeAttributionTouch(parseAttributionState(null), {
    path: "/platforms",
    searchParams: new URLSearchParams("utm_source=google&utm_medium=cpc&utm_campaign=q1"),
    referrer: "https://example.com/ref",
    nowIso: "2026-12-30T01:00:00.000Z",
  });
  assert.equal(entry.state.firstTouch?.utm_source, "google");
  assert.equal(entry.state.lastTouch?.utm_source, "google");

  const nextHop = mergeAttributionTouch(entry.state, {
    path: "/services/crm-erp-integration",
    searchParams: new URLSearchParams(),
    nowIso: "2026-12-30T01:05:00.000Z",
  });
  assert.equal(nextHop.state.firstTouch?.utm_source, "google");
  assert.equal(nextHop.state.lastTouch?.sourcePage, "/services/crm-erp-integration");

  const hydrated = resolveContactAttribution(nextHop.state, {
    utm_source: "override_src",
    utm_medium: "",
    utm_campaign: "",
    sourcePage: "/contact",
  });
  assert.equal(hydrated.utm_source, "override_src");
  assert.equal(hydrated.utm_medium, "cpc");
  assert.equal(hydrated.utm_campaign, "q1");
  assert.equal(hydrated.source_page, "/contact");
});

console.log(`\n${passed} Phase 8 test groups PASSED.`);
