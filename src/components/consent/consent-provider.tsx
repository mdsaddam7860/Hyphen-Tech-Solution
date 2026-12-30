"use client";

import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  CONSENT_COOKIE_NAME,
  CONSENT_MAX_AGE_SECONDS,
  CONSENT_STORAGE_KEY,
  type ConsentState,
  createConsentState,
  DEFAULT_CONSENT_VERSION,
  isConsentValidForVersion,
  parseConsentState,
} from "@/lib/consent/types";

type ConsentContextValue = {
  consent: ConsentState | null;
  hasValidConsent: boolean;
  hydrated: boolean;
  version: string;
  openPreferences: () => void;
  acceptAll: () => void;
  rejectOptional: () => void;
  savePreferences: (analytics: boolean, marketing: boolean) => void;
};

const ConsentContext = createContext<ConsentContextValue | null>(null);

function readCookieConsent(): ConsentState | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split("; ")) {
    if (part.startsWith(`${CONSENT_COOKIE_NAME}=`)) {
      try {
        return parseConsentState(
          decodeURIComponent(part.slice(CONSENT_COOKIE_NAME.length + 1))
        );
      } catch {
        return null;
      }
    }
  }
  return null;
}

function isExpired(state: ConsentState): boolean {
  const updatedMs = Date.parse(state.updatedAt);
  if (!Number.isFinite(updatedMs)) return true;
  return Date.now() - updatedMs > CONSENT_MAX_AGE_SECONDS * 1000;
}

function writeCookieConsent(state: ConsentState): void {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  const encoded = encodeURIComponent(JSON.stringify(state));
  document.cookie = `${CONSENT_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
}

function readStorageFallback(): ConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    return parseConsentState(window.localStorage.getItem(CONSENT_STORAGE_KEY));
  } catch {
    return null;
  }
}

function writeStorageFallback(state: ConsentState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function ConsentProvider({
  version = DEFAULT_CONSENT_VERSION,
  children,
}: {
  version?: string;
  children: React.ReactNode;
}) {
  const effectiveVersion = version.trim() || DEFAULT_CONSENT_VERSION;
  // Start null during SSR and initial client render so hydration markup is identical.
  const [hydrated, setHydrated] = useState(false);
  const [consent, setConsent] = useState<ConsentState | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [draftAnalytics, setDraftAnalytics] = useState(false);
  const [draftMarketing, setDraftMarketing] = useState(false);
  const modalTitleId = useId();
  const triggerRef = useRef<HTMLElement | null>(null);

  const syncFromSource = () => {
    const cookieState = readCookieConsent();
    if (cookieState && !isExpired(cookieState)) {
      setConsent(cookieState);
      return;
    }
    const storageState = readStorageFallback();
    if (storageState && !isExpired(storageState)) {
      setConsent(storageState);
    }
  };

  useEffect(() => {
    queueMicrotask(() => {
      syncFromSource();
      setHydrated(true);
    });

    const onStorage = (e: StorageEvent) => {
      if (e.key === CONSENT_STORAGE_KEY || e.key === null) {
        syncFromSource();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const persistConsent = (analytics: boolean, marketing: boolean) => {
    const next = createConsentState(
      { analytics, marketing },
      effectiveVersion,
      new Date().toISOString()
    );
    writeCookieConsent(next);
    writeStorageFallback(next);
    setConsent(next);
    setModalOpen(false);
  };

  const openPreferences = () => {
    if (
      typeof document !== "undefined" &&
      document.activeElement instanceof HTMLElement
    ) {
      triggerRef.current = document.activeElement;
    }
    setDraftAnalytics(hasValidConsent && consent ? consent.analytics : false);
    setDraftMarketing(hasValidConsent && consent ? consent.marketing : false);
    setModalOpen(true);
  };

  const hasValidConsent =
    hydrated && isConsentValidForVersion(consent, effectiveVersion);

  // Example (keep your existing handler names & bodies):
  const acceptAll = () => {
    persistConsent(true, true);
  };

  const rejectOptional = () => {
    persistConsent(false, false);
  };

  const savePreferences = () => {
    persistConsent(draftAnalytics, draftMarketing);
  };

  const openPreferencesRef = useRef(openPreferences);
  useEffect(() => {
    openPreferencesRef.current = openPreferences;
  });

  useEffect(() => {
    const onExternalOpen = () => openPreferencesRef.current();
    window.addEventListener("open-consent-preferences", onExternalOpen); // keep your existing event name
    return () =>
      window.removeEventListener("open-consent-preferences", onExternalOpen);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  return (
    <ConsentContext.Provider
      value={{
        consent: hasValidConsent ? consent : null,
        hasValidConsent,
        hydrated,
        version: effectiveVersion,
        openPreferences,
        acceptAll,
        rejectOptional,
        savePreferences,
      }}
    >
      {children}

      {hydrated && !hasValidConsent && !modalOpen ? (
        <section
          aria-label="Cookie consent"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white p-4 text-text shadow-lg sm:px-6"
        >
          <div className="mx-auto flex max-w-[1200px] flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-1 text-sm">
              <p className="font-semibold text-ink-900">Cookie preferences</p>
              <p className="text-muted">
                We use necessary cookies to keep the site working. Optional
                analytics and marketing scripts stay off until allowed. See our{" "}
                <Link href="/cookie-policy" className="underline">
                  Cookie Policy
                </Link>
                .
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={rejectOptional}
                className="btn btn-secondary !min-h-10 !px-4 !text-sm"
              >
                Reject optional
              </button>
              <button
                type="button"
                onClick={openPreferences}
                className="btn btn-secondary !min-h-10 !px-4 !text-sm"
              >
                Manage preferences
              </button>
              <button
                type="button"
                onClick={acceptAll}
                className="btn btn-primary !min-h-10 !px-4 !text-sm"
              >
                Accept all
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={modalTitleId}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/60 p-4"
        >
          <div className="w-full max-w-lg rounded-md border border-line bg-white p-5 text-text shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
              <div>
                <h2
                  id={modalTitleId}
                  className="text-lg font-semibold text-ink-900"
                >
                  Cookie preferences
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Policy version {effectiveVersion}. Optional categories default
                  to off.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  triggerRef.current?.focus();
                }}
                aria-label="Close cookie preferences"
                className="rounded border border-line px-2.5 py-1 text-sm font-medium text-ink-900"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-4 rounded border border-line bg-paper p-3">
                <div>
                  <p className="font-semibold text-ink-900">
                    Necessary cookies
                  </p>
                  <p className="text-xs text-muted">
                    Required for security and enquiry delivery. Always active.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked
                  disabled
                  aria-label="Necessary cookies always active"
                  className="mt-1 size-5 accent-teal"
                />
              </div>

              <label className="flex cursor-pointer items-start justify-between gap-4 rounded border border-line p-3">
                <div>
                  <p className="font-semibold text-ink-900">Analytics (GA4)</p>
                  <p className="text-xs text-muted">
                    Aggregate page views only; no contact-form personal data.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draftAnalytics}
                  onChange={(e) => setDraftAnalytics(e.target.checked)}
                  className="mt-1 size-5 accent-teal"
                />
              </label>

              <label className="flex cursor-pointer items-start justify-between gap-4 rounded border border-line p-3">
                <div>
                  <p className="font-semibold text-ink-900">
                    Marketing (Meta Pixel)
                  </p>
                  <p className="text-xs text-muted">
                    Ad measurement only when enabled; independent of analytics.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draftMarketing}
                  onChange={(e) => setDraftMarketing(e.target.checked)}
                  className="mt-1 size-5 accent-teal"
                />
              </label>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={rejectOptional}
                className="btn btn-secondary !min-h-10 !px-4 !text-sm"
              >
                Reject optional
              </button>
              <button
                type="button"
                onClick={() => savePreferences()}
                className="btn btn-secondary !min-h-10 !px-4 !text-sm"
              >
                Save preferences
              </button>
              <button
                type="button"
                onClick={acceptAll}
                className="btn btn-primary !min-h-10 !px-4 !text-sm"
              >
                Accept all
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </ConsentContext.Provider>
  );
}

export function useConsent(): ConsentContextValue {
  const ctx = useContext(ConsentContext);
  if (!ctx) throw new Error("useConsent must be used inside ConsentProvider.");
  return ctx;
}
