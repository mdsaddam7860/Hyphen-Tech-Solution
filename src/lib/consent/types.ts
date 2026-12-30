export type ConsentState = {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  version: string;
  updatedAt: string;
};

export type ConsentChoiceInput = {
  analytics: boolean;
  marketing: boolean;
};

export const CONSENT_COOKIE_NAME = "hyphen_consent";
export const CONSENT_STORAGE_KEY = "hyphen_consent_v1";
export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 days
export const DEFAULT_CONSENT_VERSION = "2026-12-30";
export const OPEN_CONSENT_PREFERENCES_EVENT = "hyphen:open-consent-preferences";

export function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

export function createConsentState(
  input: ConsentChoiceInput,
  version: string = DEFAULT_CONSENT_VERSION,
  updatedAt: string = new Date().toISOString(),
): ConsentState {
  return {
    necessary: true,
    analytics: Boolean(input.analytics),
    marketing: Boolean(input.marketing),
    version: version.trim() || DEFAULT_CONSENT_VERSION,
    updatedAt,
  };
}

export function parseConsentState(raw: unknown): ConsentState | null {
  if (!raw) return null;
  let obj: unknown = raw;
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== "object") return null;
  const record = obj as Record<string, unknown>;
  if (typeof record.analytics !== "boolean" || typeof record.marketing !== "boolean") return null;
  if (typeof record.version !== "string" || !record.version.trim()) return null;
  if (!isValidIsoTimestamp(record.updatedAt)) return null;

  return {
    necessary: true,
    analytics: record.analytics,
    marketing: record.marketing,
    version: record.version.trim().slice(0, 32),
    updatedAt: record.updatedAt,
  };
}

export function isConsentValidForVersion(state: ConsentState | null, activeVersion: string): boolean {
  if (!state) return false;
  return state.version === (activeVersion.trim() || DEFAULT_CONSENT_VERSION);
}
