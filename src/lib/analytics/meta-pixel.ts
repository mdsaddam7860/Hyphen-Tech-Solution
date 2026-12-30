type FbqFn = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[][];
  loaded?: boolean;
  version?: string;
  push?: (...args: unknown[]) => void;
};

declare global {
  interface Window {
    fbq?: FbqFn;
    _fbq?: FbqFn;
  }
}

let initializedPixelId: string | null = null;
let lastTrackedPixelPath: string | null = null;

function ensureFbqQueue(): FbqFn | null {
  if (typeof window === "undefined") return null;
  if (!window.fbq) {
    const n: FbqFn = function fbq(...args: unknown[]) {
      if (n.callMethod) {
        n.callMethod(...args);
      } else {
        n.queue?.push(args);
      }
    };
    n.queue = [];
    n.loaded = true;
    n.version = "2.0";
    window.fbq = n;
    window._fbq = n;
  }
  return window.fbq;
}

export function initMetaPixel(pixelId: string): void {
  if (typeof document === "undefined") return;
  const trimmed = pixelId.trim();
  if (!trimmed) return;

  const fbq = ensureFbqQueue();
  if (!fbq) return;

  if (initializedPixelId !== trimmed) {
    const scriptId = "hyphen-meta-pixel-script";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.async = true;
      script.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.appendChild(script);
    }
    fbq("set", "autoConfig", false, trimmed);
    fbq("init", trimmed);
    initializedPixelId = trimmed;
  } else {
    // Re-consent after prior revocation without duplicating script/init
    fbq("consent", "grant");
  }
}

export function trackMetaPixelPageView(pixelId: string, path: string): void {
  if (typeof window === "undefined") return;
  const trimmed = pixelId.trim();
  if (!trimmed || initializedPixelId !== trimmed) return;
  const key = `${trimmed}:${path}`;
  if (lastTrackedPixelPath === key) return;
  lastTrackedPixelPath = key;
  window.fbq?.("track", "PageView");
}

export function revokeMetaPixelConsent(): void {
  if (typeof window === "undefined") return;
  lastTrackedPixelPath = null;
  window.fbq?.("consent", "revoke");
}

export function resetMetaPixelStateForTests(): void {
  initializedPixelId = null;
  lastTrackedPixelPath = null;
}
