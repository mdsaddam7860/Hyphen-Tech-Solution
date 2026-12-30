"use client";

import { OPEN_CONSENT_PREFERENCES_EVENT } from "@/lib/consent/types";

export function CookieSettingsButton({ className = "tap !text-on-dark cursor-pointer underline" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_PREFERENCES_EVENT))}
      className={className}
    >
      Cookie settings
    </button>
  );
}
