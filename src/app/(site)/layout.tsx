import { AnalyticsRuntime } from "@/components/analytics/analytics-runtime";
import { AttributionTracker } from "@/components/attribution/attribution-tracker";
import { ConsentProvider } from "@/components/consent/consent-provider";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { JsonLd } from "@/components/ui/json-ld";
import { organizationSchema } from "@/lib/seo";
import { getPublicAnalyticsConfig } from "@/server/analytics/config";
import { getPublicSiteConfig } from "@/server/content/provider";
import { isPreviewHeldActive } from "@/server/governance/publication-gate";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [cfg, analyticsCfg] = await Promise.all([getPublicSiteConfig(), getPublicAnalyticsConfig()]);
  const showReviewBanner = isPreviewHeldActive();
  return (
    <ConsentProvider version={analyticsCfg.consentVersion}>
      <AttributionTracker />
      <AnalyticsRuntime config={analyticsCfg} />
      <a href="#main" className="btn btn-primary sr-only focus:not-sr-only focus:!fixed focus:top-2 focus:left-2 focus:z-50">Skip to content</a>
      {showReviewBanner ? <aside aria-label="Review mode" className="bg-[#ffd27a] px-4 py-1 text-center text-sm text-ink-900">Review mode: draft pages and unconfirmed claims are showing. Not for publication.</aside> : null}
      <Header />
      <main id="main" tabIndex={-1}>{children}</main>
      <Footer />
      <JsonLd data={organizationSchema(cfg)} />
    </ConsentProvider>
  );
}
