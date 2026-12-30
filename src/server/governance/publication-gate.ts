import "server-only";
import type { ClaimKey, DeliveryModel, PublishDecision, PublicServiceStatus, PlatformClaim, WorkflowStatus } from "@prisma/client";

export type ApprovalCheckInput = {
  publish: PublishDecision;
  publicStatus: PublicServiceStatus | null;
  delivery: DeliveryModel | null;
  evidence: string | null;
  wordingApproved: boolean;
  finalApproval: boolean;
};

export type PlatformApprovalCheckInput = ApprovalCheckInput & {
  canDeliver: boolean;
  acceptingProjects: boolean;
  claim: PlatformClaim | null;
};

/**
 * Preview switches are strictly ignored when SITE_ENV=production.
 */
export function isPreviewHeldActive(): boolean {
  return process.env.SITE_ENV !== "production" && process.env.PREVIEW_HELD === "1";
}

export function isSheetR11ScenarioActive(): boolean {
  return process.env.SITE_ENV !== "production" && process.env.APPROVAL_SCENARIO === "sheet-r11";
}

/**
 * Exact mirror of src/content/registry.ts isApproved().
 */
export function isBusinessApproved(d: ApprovalCheckInput | null | undefined): boolean {
  if (!d) return false;
  return Boolean(
    d.publish === "YES" &&
      d.publicStatus &&
      d.delivery &&
      d.evidence &&
      d.wordingApproved &&
      d.finalApproval &&
      !(d.delivery === "PLANNED" && d.publicStatus !== "IN_DEVELOPMENT"),
  );
}

export function isPlatformApproved(d: PlatformApprovalCheckInput | null | undefined): boolean {
  if (!d) return false;
  return isBusinessApproved(d) && Boolean(d.canDeliver && d.acceptingProjects && d.claim && d.claim !== "NOT_OFFERED");
}

const SHEET_R11_PREVIEW_IN_DEV = new Set(["ai-automation", "ai-voice-agents"]);
const SHEET_R11_PREVIEW_OFFERED = new Set([
  "whatsapp-automation",
  "erp-solutions",
  "ui-ux-design",
  "digital-marketing",
  "content-marketing",
  "email-marketing",
]);

export function isServiceVisibleByGate(
  serviceKey: string,
  approval: ApprovalCheckInput | null | undefined,
): boolean {
  if (isPreviewHeldActive()) return true;
  if (isBusinessApproved(approval)) return true;
  if (isSheetR11ScenarioActive()) {
    return SHEET_R11_PREVIEW_IN_DEV.has(serviceKey) || SHEET_R11_PREVIEW_OFFERED.has(serviceKey);
  }
  return false;
}

export function isServiceInDevelopmentByGate(
  serviceKey: string,
  approval: ApprovalCheckInput | null | undefined,
  inDevelopmentFlag: boolean,
): boolean {
  if (approval?.publicStatus === "IN_DEVELOPMENT") return true;
  if (!approval && inDevelopmentFlag) return true;
  if (isSheetR11ScenarioActive() && SHEET_R11_PREVIEW_IN_DEV.has(serviceKey)) return true;
  return false;
}

export function isClaimConfirmedByGate(
  claimKey: ClaimKey,
  confirmedMap: ReadonlyMap<ClaimKey, boolean>,
): boolean {
  if (isPreviewHeldActive()) return true;
  return confirmedMap.get(claimKey) === true;
}

export function containsUnfinishedLegalPlaceholder(blocksJson: unknown): boolean {
  try {
    return JSON.stringify(blocksJson).includes("[CONFIRM");
  } catch {
    return true;
  }
}

export type EntryGateContext = {
  kind: string;
  path: string;
  slug: string;
  workflowStatus: WorkflowStatus;
  deletedAt: Date | null;
  blocksJson: unknown;
  requiredClaimKey: ClaimKey | null;
  requiredPlatformKeys: string[];
  visiblePlatformKeys: ReadonlySet<string>;
  confirmedClaims: ReadonlyMap<ClaimKey, boolean>;
  liveServiceSlugs: ReadonlySet<string>;
  liveIntegrationCount: number;
};

/**
 * Decoupled two-gate check used by BOTH file and DB providers:
 *   1. CMS editorial state must be PUBLISHED (not DRAFT/IN_REVIEW/ARCHIVED) and not soft-deleted.
 *   2. Business governance gates (ServiceApproval, PlatformApproval, ErpModuleApproval,
 *      ClaimGate, legal [CONFIRM check, non-empty hubs) MUST independently pass.
 */
export function isEntryPubliclyLive(ctx: EntryGateContext): boolean {
  if (ctx.deletedAt) return false;
  if (isPreviewHeldActive()) return true;

  if (ctx.kind === "LEGAL" && containsUnfinishedLegalPlaceholder(ctx.blocksJson)) return false;
  if (ctx.kind === "SERVICE" && !ctx.liveServiceSlugs.has(ctx.slug)) return false;
  if (ctx.requiredClaimKey && !isClaimConfirmedByGate(ctx.requiredClaimKey, ctx.confirmedClaims)) return false;
  if (ctx.requiredPlatformKeys.some((id) => !ctx.visiblePlatformKeys.has(id))) return false;
  if (ctx.path === "/services" && ctx.liveServiceSlugs.size === 0) return false;
  if (ctx.path === "/platforms" && ctx.visiblePlatformKeys.size === 0) return false;
  if (ctx.path === "/integrations" && ctx.liveIntegrationCount === 0) return false;

  return ctx.workflowStatus === "PUBLISHED" || Boolean(ctx.requiredClaimKey);
}

/**
 * Admin-only diagnostic explainer returning the exact reason(s) an entry is live or gated (404).
 * Never called on public routes.
 */
export function explainEntryGate(ctx: EntryGateContext): { isLive: boolean; blockers: string[] } {
  const blockers: string[] = [];
  if (ctx.deletedAt) blockers.push("Entry is archived/soft-deleted.");
  if (ctx.kind === "LEGAL" && containsUnfinishedLegalPlaceholder(ctx.blocksJson)) {
    blockers.push("Legal text still contains [CONFIRM: ...] placeholders.");
  }
  if (ctx.kind === "SERVICE" && !ctx.liveServiceSlugs.has(ctx.slug)) {
    blockers.push(`No primary service approval is active for slug "${ctx.slug}" (approve in Approvals).`);
  }
  if (ctx.requiredClaimKey && !isClaimConfirmedByGate(ctx.requiredClaimKey, ctx.confirmedClaims)) {
    blockers.push(`Required claim gate "${ctx.requiredClaimKey}" is not confirmed in Approvals.`);
  }
  const missingPlatforms = ctx.requiredPlatformKeys.filter((id) => !ctx.visiblePlatformKeys.has(id));
  if (missingPlatforms.length > 0) {
    blockers.push(`Required platform approval missing: ${missingPlatforms.join(", ")}.`);
  }
  if (ctx.path === "/services" && ctx.liveServiceSlugs.size === 0) {
    blockers.push("No approved services exist yet (hub stays hidden).");
  }
  if (ctx.path === "/platforms" && ctx.visiblePlatformKeys.size === 0) {
    blockers.push("No approved platforms exist yet (hub stays hidden).");
  }
  if (ctx.path === "/integrations" && ctx.liveIntegrationCount === 0) {
    blockers.push("No live integration pages exist yet (hub stays hidden).");
  }
  if (ctx.workflowStatus !== "PUBLISHED" && !ctx.requiredClaimKey) {
    blockers.push(`CMS workflow is ${ctx.workflowStatus} (must be PUBLISHED to show on the website).`);
  }

  return { isLive: isEntryPubliclyLive(ctx), blockers };
}

/** Extracts pathname without #hash or ?query for navigation live-link checks. */
export function pathnameOnly(href: string): string {
  const hashIdx = href.indexOf("#");
  const qIdx = href.indexOf("?");
  let end = href.length;
  if (hashIdx !== -1 && hashIdx < end) end = hashIdx;
  if (qIdx !== -1 && qIdx < end) end = qIdx;
  const cleaned = href.slice(0, end);
  return cleaned || "/";
}
