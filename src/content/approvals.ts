import "server-only";

/**
 * The only place where publication approvals live. Server only: `delivery` and
 * `evidence` must never reach the browser.
 * Source: "Hyphen service confirmation sheet".
 */
export type PublicStatus = "delivered" | "offered" | "in-development";
export type Delivery = "in-house" | "in-house-or-contractor" | "partner" | "planned";

export type Decision = {
  publish: "yes" | "no" | "pending";
  status: PublicStatus | null;
  delivery: Delivery | null;
  evidence: string | null;
  wordingApproved: boolean;
  finalApproval: boolean;
};

export type PlatformDecision = Decision & {
  canDeliver: boolean;
  acceptingProjects: boolean;
  claim: "delivered-experience" | "can-implement" | "not-offered" | null;
};

export type Approvals = {
  services: Record<string, Decision | undefined>;
  erpModules: Record<string, Decision | undefined>;
  platforms: Record<string, PlatformDecision | undefined>;
};

const yes = (status: PublicStatus, delivery: Delivery = "in-house", evidence = "Confirmation sheet, revision 11"): Decision =>
  ({ publish: "yes", status, delivery, evidence, wordingApproved: true, finalApproval: true });
const platform = (status: PublicStatus, claim: PlatformDecision["claim"], evidence?: string): PlatformDecision =>
  ({ ...yes(status, "in-house", evidence), canDeliver: true, acceptingProjects: true, claim });
const all = (ids: string[], d: Decision) => Object.fromEntries(ids.map((id) => [id, d]));

const ownerDecision = "Owner decision, 29 December 2026: delivered core only";
const fullOffering = "Owner decision, 29 December 2026: full service offering";

/**
 * Ready to accept projects, with no past delivery claimed. Do not move any of
 * these to "delivered" without the owner's confirmation and evidence.
 */
const offered = (delivery: Delivery) => yes("offered", delivery, fullOffering);

/**
 * CONFIRMED approvals. Anything missing is Pending, so unpublished.
 * Add an entry here only after the owner confirms it.
 */
export const confirmedApprovals: Approvals = {
  services: {
    ...all(["integration-engineering", "crm-erp-integration", "api-integration", "ipaas-implementation", "workflow-automation", "custom-software-engineering"], yes("delivered", "in-house", ownerDecision)),
    ...all(["web-development", "website-redesign", "conversion-tracking", "meta-pixel", "ecommerce-development"], offered("in-house")),
    ...all(["paid-advertising", "lead-generation", "seo", "local-seo", "keyword-research", "social-media-marketing", "ecommerce-management", "marketplace-management"], offered("in-house-or-contractor")),
  },
  erpModules: {},
  platforms: {
    zapier: platform("delivered", "delivered-experience", ownerDecision),
    hubspot: platform("delivered", "delivered-experience", ownerDecision),
    netsuite: platform("delivered", "delivered-experience", ownerDecision),
    wordpress: platform("offered", "can-implement", fullOffering),
    nextjs: platform("offered", "can-implement", fullOffering),
  },
};

/**
 * Preview only (APPROVAL_SCENARIO=sheet-r11): the confirmed services plus the
 * ones still unconfirmed, to review their pages and the "In development" label.
 */
const sheetR11: Approvals = {
  services: {
    ...all(["ai-automation", "ai-voice-agents"], yes("in-development", "planned")),
    ...all(["whatsapp-automation", "erp-solutions", "ui-ux-design", "digital-marketing", "content-marketing", "email-marketing"], yes("offered")),
    ...confirmedApprovals.services,
  },
  erpModules: {},
  platforms: confirmedApprovals.platforms,
};

export const scenario = process.env.SITE_ENV !== "production" && process.env.APPROVAL_SCENARIO === "sheet-r11";
export const approvals: Approvals = scenario ? sheetR11 : confirmedApprovals;
