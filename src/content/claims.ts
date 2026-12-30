import type { ClaimKey } from "./types";

/**
 * The claims gate (technical-decisions.md). Set a value to true only after the
 * owner has confirmed it. PREVIEW_HELD=1 shows everything for local review and is ignored when
 * SITE_ENV=production.
 */
export const confirmedClaims: Record<ClaimKey, boolean> = {
  workingTerms: false, // Q4: written quote, milestone billing, source code handover
  priorWork: false, // Q5: permission to describe the three delivered flows
  toolkitLink: false, // Q5: may the personal-name npm toolkit be linked
};

export const previewHeld = process.env.SITE_ENV !== "production" && process.env.PREVIEW_HELD === "1";

export const claim = (key: ClaimKey): boolean => previewHeld || confirmedClaims[key];
