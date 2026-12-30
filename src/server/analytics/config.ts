import "server-only";
import { DEFAULT_CONSENT_VERSION } from "@/lib/consent/types";
import type { PublicAnalyticsConfig } from "@/components/analytics/analytics-runtime";

export type AnalyticsAdminConfig = PublicAnalyticsConfig & {
  consentVersion: string;
  ga4Source: "db" | "env" | "none";
  metaPixelSource: "db" | "env" | "none";
};

function parseBoolFlag(raw: unknown, fallback: boolean): boolean {
  if (typeof raw === "boolean") return raw;
  if (typeof raw !== "string") return fallback;
  const v = raw.trim().toLowerCase();
  if (v === "1" || v === "true" || v === "yes" || v === "on") return true;
  if (v === "0" || v === "false" || v === "no" || v === "off") return false;
  return fallback;
}

export async function getPublicAnalyticsConfig(): Promise<AnalyticsAdminConfig> {
  const envGa4 = (process.env.GA4_MEASUREMENT_ID || "").trim();
  const envPixel = (process.env.META_PIXEL_ID || "").trim();

  let dbGa4 = "";
  let dbPixel = "";
  let dbAnalyticsEnabled: boolean | null = null;
  let dbMarketingEnabled: boolean | null = null;
  let dbConsentVersion = "";

  if (process.env.DATABASE_URL) {
    try {
      const { prisma } = await import("@/server/db/prisma");
      const rows = await prisma.siteSetting.findMany({
        where: {
          key: {
            in: [
              "analytics.ga4_measurement_id",
              "analytics.meta_pixel_id",
              "analytics.analytics_enabled",
              "analytics.marketing_enabled",
              "analytics.consent_version",
            ],
          },
        },
      });
      for (const r of rows) {
        if (r.isSecret) continue;
        if (r.key === "analytics.ga4_measurement_id" && typeof r.valueJson === "string") dbGa4 = r.valueJson.trim();
        if (r.key === "analytics.meta_pixel_id" && typeof r.valueJson === "string") dbPixel = r.valueJson.trim();
        if (r.key === "analytics.analytics_enabled") dbAnalyticsEnabled = parseBoolFlag(r.valueJson, false);
        if (r.key === "analytics.marketing_enabled") dbMarketingEnabled = parseBoolFlag(r.valueJson, false);
        if (r.key === "analytics.consent_version" && typeof r.valueJson === "string") dbConsentVersion = r.valueJson.trim();
      }
    } catch {
      // Safe fallback to env/defaults if DB is unreachable
    }
  }

  const ga4MeasurementId = dbGa4 || envGa4;
  const metaPixelId = dbPixel || envPixel;
  const ga4Source: "db" | "env" | "none" = dbGa4 ? "db" : envGa4 ? "env" : "none";
  const metaPixelSource: "db" | "env" | "none" = dbPixel ? "db" : envPixel ? "env" : "none";

  // Safe default: optional tracking is disabled unless explicitly enabled AND ID is configured.
  const analyticsEnabled = Boolean(ga4MeasurementId) && (dbAnalyticsEnabled ?? false);
  const marketingEnabled = Boolean(metaPixelId) && (dbMarketingEnabled ?? false);
  const consentVersion = (dbConsentVersion || DEFAULT_CONSENT_VERSION).slice(0, 32);

  return {
    ga4MeasurementId,
    metaPixelId,
    analyticsEnabled,
    marketingEnabled,
    consentVersion,
    ga4Source,
    metaPixelSource,
  };
}
