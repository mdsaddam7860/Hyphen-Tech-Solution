"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useConsent } from "@/components/consent/consent-provider";
import {
  initGa4,
  setGa4ConsentModeDefaults,
  trackGa4PageView,
  updateGa4ConsentMode,
} from "@/lib/analytics/ga4";
import {
  initMetaPixel,
  revokeMetaPixelConsent,
  trackMetaPixelPageView,
} from "@/lib/analytics/meta-pixel";

export type PublicAnalyticsConfig = {
  ga4MeasurementId: string;
  metaPixelId: string;
  analyticsEnabled: boolean;
  marketingEnabled: boolean;
};

function AnalyticsRuntimeInner({ config }: { config: PublicAnalyticsConfig }) {
  const pathname = usePathname();
  const { consent, hasValidConsent } = useConsent();

  useEffect(() => {
    setGa4ConsentModeDefaults();
  }, []);

  const analyticsAllowed = Boolean(
    hasValidConsent &&
      consent?.analytics &&
      config.analyticsEnabled &&
      config.ga4MeasurementId
  );
  const marketingAllowed = Boolean(
    hasValidConsent &&
      consent?.marketing &&
      config.marketingEnabled &&
      config.metaPixelId
  );
  const fullPath = pathname;

  useEffect(() => {
    if (analyticsAllowed) {
      initGa4(config.ga4MeasurementId);
      trackGa4PageView(config.ga4MeasurementId, fullPath);
    } else if (config.ga4MeasurementId) {
      updateGa4ConsentMode(false);
    }
  }, [analyticsAllowed, config.ga4MeasurementId, fullPath]);

  useEffect(() => {
    if (marketingAllowed) {
      initMetaPixel(config.metaPixelId);
      trackMetaPixelPageView(config.metaPixelId, fullPath);
    } else if (hasValidConsent && consent && !consent.marketing) {
      revokeMetaPixelConsent();
    }
  }, [
    marketingAllowed,
    hasValidConsent,
    consent,
    config.metaPixelId,
    fullPath,
  ]);

  return null;
}

export function AnalyticsRuntime({
  config,
}: {
  config: PublicAnalyticsConfig;
}) {
  return (
    <Suspense fallback={null}>
      <AnalyticsRuntimeInner config={config} />
    </Suspense>
  );
}
