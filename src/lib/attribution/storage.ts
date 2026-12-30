export type AttributionTouch = {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_term: string;
  utm_content: string;
  landingPage: string;
  sourcePage: string;
  referrer: string;
  capturedAt: string;
};

export type AttributionState = {
  firstTouch: AttributionTouch | null;
  lastTouch: AttributionTouch | null;
};

export const ATTRIBUTION_COOKIE_NAME = "hyphen_attr";
export const ATTRIBUTION_STORAGE_KEY = "hyphen_attr_v1";
export const ATTRIBUTION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days retention

function sanitizeField(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\r\n\t\0]/g, "").trim().slice(0, maxLen);
}

function sanitizePath(raw: unknown): string {
  const s = sanitizeField(raw, 200);
  if (!s.startsWith("/") || s.startsWith("//")) return "/";
  return s;
}

function sanitizeReferrer(raw: unknown): string {
  const s = sanitizeField(raw, 240);
  if (!s) return "";
  try {
    const u = new URL(s);
    if (u.protocol === "https:" || u.protocol === "http:") {
      return `${u.origin}${u.pathname}`.slice(0, 200);
    }
  } catch {
    return "";
  }
  return "";
}

function parseTouch(raw: unknown): AttributionTouch | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const touch: AttributionTouch = {
    utm_source: sanitizeField(r.utm_source, 100),
    utm_medium: sanitizeField(r.utm_medium, 100),
    utm_campaign: sanitizeField(r.utm_campaign, 120),
    utm_term: sanitizeField(r.utm_term, 120),
    utm_content: sanitizeField(r.utm_content, 120),
    landingPage: sanitizePath(r.landingPage || "/"),
    sourcePage: sanitizePath(r.sourcePage || "/"),
    referrer: sanitizeReferrer(r.referrer),
    capturedAt: sanitizeField(r.capturedAt, 40) || new Date().toISOString(),
  };
  return touch;
}

export function parseAttributionState(raw: unknown): AttributionState {
  if (!raw) return { firstTouch: null, lastTouch: null };
  let obj: unknown = raw;
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw);
    } catch {
      return { firstTouch: null, lastTouch: null };
    }
  }
  if (!obj || typeof obj !== "object") return { firstTouch: null, lastTouch: null };
  const record = obj as Record<string, unknown>;
  return {
    firstTouch: parseTouch(record.firstTouch),
    lastTouch: parseTouch(record.lastTouch),
  };
}

export function mergeAttributionTouch(
  current: AttributionState,
  input: {
    path: string;
    searchParams: URLSearchParams;
    referrer?: string;
    nowIso?: string;
  },
): { state: AttributionState; changed: boolean } {
  const utmSource = sanitizeField(input.searchParams.get("utm_source"), 100);
  const utmMedium = sanitizeField(input.searchParams.get("utm_medium"), 100);
  const utmCampaign = sanitizeField(input.searchParams.get("utm_campaign"), 120);
  const utmTerm = sanitizeField(input.searchParams.get("utm_term"), 120);
  const utmContent = sanitizeField(input.searchParams.get("utm_content"), 120);
  const hasUtm = Boolean(utmSource || utmMedium || utmCampaign || utmTerm || utmContent);
  const safePath = sanitizePath(input.path);
  const safeRef = sanitizeReferrer(input.referrer);
  const capturedAt = input.nowIso ?? new Date().toISOString();

  const touch: AttributionTouch = {
    utm_source: utmSource,
    utm_medium: utmMedium,
    utm_campaign: utmCampaign,
    utm_term: utmTerm,
    utm_content: utmContent,
    landingPage: safePath,
    sourcePage: safePath,
    referrer: safeRef,
    capturedAt,
  };

  if (!current.firstTouch) {
    return {
      changed: true,
      state: { firstTouch: touch, lastTouch: touch },
    };
  }

  if (hasUtm) {
    return {
      changed: true,
      state: {
        firstTouch: current.firstTouch,
        lastTouch: { ...touch, landingPage: current.firstTouch.landingPage },
      },
    };
  }

  const prevLast = current.lastTouch ?? current.firstTouch;
  if (prevLast.sourcePage === safePath) {
    return { changed: false, state: current };
  }

  return {
    changed: true,
    state: {
      firstTouch: current.firstTouch,
      lastTouch: {
        ...prevLast,
        sourcePage: safePath,
        capturedAt,
      },
    },
  };
}

export function resolveContactAttribution(
  stored: AttributionState,
  queryParams: {
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    sourcePage?: string;
  },
): {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  source_page: string;
} {
  const active = stored.lastTouch ?? stored.firstTouch;
  return {
    utm_source: sanitizeField(queryParams.utm_source, 100) || active?.utm_source || "",
    utm_medium: sanitizeField(queryParams.utm_medium, 100) || active?.utm_medium || "",
    utm_campaign: sanitizeField(queryParams.utm_campaign, 120) || active?.utm_campaign || "",
    source_page: sanitizePath(queryParams.sourcePage || active?.sourcePage || "/contact"),
  };
}

export function readAttributionFromBrowser(): AttributionState {
  if (typeof document === "undefined") return { firstTouch: null, lastTouch: null };
  for (const part of document.cookie.split("; ")) {
    if (part.startsWith(`${ATTRIBUTION_COOKIE_NAME}=`)) {
      try {
        return parseAttributionState(decodeURIComponent(part.slice(ATTRIBUTION_COOKIE_NAME.length + 1)));
      } catch {
        return { firstTouch: null, lastTouch: null };
      }
    }
  }
  try {
    return parseAttributionState(window.localStorage.getItem(ATTRIBUTION_STORAGE_KEY));
  } catch {
    return { firstTouch: null, lastTouch: null };
  }
}

export function writeAttributionToBrowser(state: AttributionState): void {
  if (typeof document === "undefined") return;
  const serialized = JSON.stringify(state);
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${ATTRIBUTION_COOKIE_NAME}=${encodeURIComponent(serialized)}; Path=/; Max-Age=${ATTRIBUTION_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
  try {
    window.localStorage.setItem(ATTRIBUTION_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage errors
  }
}
