declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let initializedMeasurementId: string | null = null;
let lastTrackedPageKey: string | null = null;

function ensureGtagQueue(): void {
  if (typeof window === "undefined") return;
  const dl = (window.dataLayer = window.dataLayer || []);
  if (!window.gtag) {
    // Official Google gtag queue signature pushes IArguments/array entries to dataLayer.

    window.gtag = function gtag(...args: unknown[]) {
      dl.push(args);
    };

  }
}

export function setGa4ConsentModeDefaults(): void {
  if (typeof window === "undefined") return;
  ensureGtagQueue();
  window.gtag?.("consent", "default", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
}

export function updateGa4ConsentMode(granted: boolean): void {
  if (typeof window === "undefined") return;
  ensureGtagQueue();
  window.gtag?.("consent", "update", {
    analytics_storage: granted ? "granted" : "denied",
  });
  if (!granted) {
    lastTrackedPageKey = null;
  }
}

export function initGa4(measurementId: string, hasAnalyticsConsent = false): void {
  if (typeof document === "undefined") return;
  const trimmed = measurementId.trim();
  if (!trimmed) return;

  ensureGtagQueue();
  updateGa4ConsentMode(hasAnalyticsConsent);

  if (initializedMeasurementId === trimmed) return;
  const scriptId = "hyphen-ga4-script";
  if (!document.getElementById(scriptId)) {
    const script = document.createElement("script");
    script.id = scriptId;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(trimmed)}`;
    document.head.appendChild(script);
  }

  window.gtag?.("js", new Date());
  window.gtag?.("config", trimmed, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  initializedMeasurementId = trimmed;
}

export function trackGa4PageView(measurementId: string, path: string): void {
  if (typeof window === "undefined") return;
  const trimmed = measurementId.trim();
  if (!trimmed || initializedMeasurementId !== trimmed) return;
  const key = `${trimmed}:${path}`;
  if (lastTrackedPageKey === key) return;
  lastTrackedPageKey = key;
  window.gtag?.("event", "page_view", { page_path: path });
}

export function resetGa4TrackingStateForTests(): void {
  initializedMeasurementId = null;
  lastTrackedPageKey = null;
}
