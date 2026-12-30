import { z } from "zod";

// Reusable block schemas matching src/content/types.ts + conditional seed predicates
const faqItemSchema = z.object({
  question: z.string().trim().min(1).max(400),
  answer: z.string().trim().min(1).max(4000),
});

const blockBase = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  requiresServiceKey: z.string().trim().min(1).max(120).optional(),
  requiresPlatformKey: z.string().trim().min(1).max(120).optional(),
  dynamicErpSectors: z.boolean().optional(),
});

export const contentBlockSchema = z.discriminatedUnion("type", [
  blockBase.extend({ type: z.literal("text"), heading: z.string().trim().min(1).max(200), body: z.array(z.string().trim().min(1).max(6000)).min(1) }),
  blockBase.extend({
    type: z.literal("list"),
    heading: z.string().trim().min(1).max(200),
    intro: z.string().trim().max(1000).optional(),
    items: z.array(z.object({ title: z.string().trim().min(1).max(200), text: z.string().trim().min(1).max(2000) })),
  }),
  blockBase.extend({
    type: z.literal("steps"),
    heading: z.string().trim().min(1).max(200),
    items: z.array(z.object({ title: z.string().trim().min(1).max(200), text: z.string().trim().min(1).max(2000) })).min(1),
  }),
  blockBase.extend({
    type: z.literal("flow"),
    heading: z.string().trim().min(1).max(200),
    intro: z.string().trim().max(1000).optional(),
    steps: z.array(z.string().trim().min(1).max(300)).min(1),
  }),
  blockBase.extend({
    type: z.literal("table"),
    heading: z.string().trim().min(1).max(200),
    intro: z.string().trim().max(1000).optional(),
    columns: z.array(z.string().trim().min(1).max(200)).min(1),
    rows: z.array(z.array(z.string().max(1000))),
  }),
  blockBase.extend({
    type: z.literal("faq"),
    heading: z.string().trim().min(1).max(200),
    items: z.array(faqItemSchema).min(1),
  }),
]);

// Helper: strip forbidden ownership/governance fields from client payloads (.strip() removes unknown keys by default)
export const contentKindEnum = z.enum([
  "PAGE", "SERVICE", "PLATFORM", "INTEGRATION", "INDUSTRY", "REGION", "ARTICLE", "CASE_STUDY", "LEGAL",
]);
export const workflowStatusEnum = z.enum(["DRAFT", "IN_REVIEW", "PUBLISHED", "ARCHIVED"]);
export const claimKeyEnum = z.enum(["WORKING_TERMS", "PRIOR_WORK", "TOOLKIT_LINK"]);
export const roleEnum = z.enum(["SUPER_ADMIN", "ADMIN", "EDITOR", "SEO_MANAGER"]);

const safePathSchema = z
  .string()
  .trim()
  .min(1)
  .max(240)
  .refine((p) => p.startsWith("/") && !p.startsWith("//") && !p.includes("..") && !p.includes("\\"), {
    message: "Path must start with '/' and contain no traversal segments.",
  });

export const createContentEntrySchema = z.object({
  kind: contentKindEnum,
  slug: z.string().trim().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase slug with hyphens only"),
  path: safePathSchema,
  title: z.string().trim().min(1).max(200),
  combinedTitle: z.string().trim().max(200).nullable().optional(),
  label: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(1000),
  eyebrow: z.string().trim().max(120).nullable().optional(),
  evidenceLabel: z.enum(["Client project", "Prior engineering experience", "Demo build"]).nullable().optional(),
  serviceKey: z.string().trim().max(120).nullable().optional(),
  parentPath: safePathSchema.nullable().optional(),
  relatedPaths: z.array(safePathSchema).max(20).optional(),
  blocksJson: z.array(contentBlockSchema).max(40).default([]),
  requiredClaimKey: claimKeyEnum.nullable().optional(),
  requiredPlatformKeys: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  inDevelopmentDefault: z.boolean().optional(),
  noSitemap: z.boolean().optional(),
  productNamesNote: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
  changeNote: z.string().trim().max(300).optional(),
}).strip(); // Strips any client-supplied updatedById, createdById, workflowStatus, etc.

export const updateContentEntrySchema = createContentEntrySchema.partial().omit({ kind: true }).strip();

export const workflowTransitionSchema = z.object({
  targetStatus: workflowStatusEnum,
  changeNote: z.string().trim().max(300).optional(),
}).strip();

// Catalog models (Option 1: server ALWAYS injects updatedById = session.user.id; client value stripped!)
export const serviceCatalogCreateSchema = z.object({
  id: z.string().trim().min(2).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  categoryId: z.string().trim().min(1).max(60),
  pageSlug: z.string().trim().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  entryId: z.string().trim().nullable().optional(),
  anchor: z.string().trim().max(100).nullable().optional(),
  title: z.string().trim().min(1).max(200),
  navLabel: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(1000),
  inDevelopmentFlag: z.boolean().default(false),
  showInNav: z.boolean().default(true),
  showOnHomepage: z.boolean().default(true),
  showInSitemap: z.boolean().default(true),
  regions: z.array(z.enum(["IN", "AE"])).min(1).default(["IN", "AE"]),
  sortOrder: z.number().int().min(0).max(10000).default(0),
}).strip();

export const serviceCatalogUpdateSchema = serviceCatalogCreateSchema.partial().omit({ id: true }).strip();

export const platformCatalogCreateSchema = z.object({
  id: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1).max(120),
  text: z.string().trim().min(1).max(500),
  href: z.string().trim().min(1).max(240).refine((h) => h.startsWith("/") && !h.startsWith("//"), "Relative path required"),
  entryId: z.string().trim().nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).default(0),
}).strip();

export const platformCatalogUpdateSchema = platformCatalogCreateSchema.partial().omit({ id: true }).strip();

export const erpSectorCreateSchema = z.object({
  id: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1).max(160),
  care: z.string().trim().min(1).max(600),
  sortOrder: z.number().int().min(0).max(10000).default(0),
}).strip();

export const erpSectorUpdateSchema = erpSectorCreateSchema.partial().omit({ id: true }).strip();

export const erpModuleCreateSchema = z.object({
  id: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  sectorId: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(600),
  sortOrder: z.number().int().min(0).max(10000).default(0),
}).strip();

export const erpModuleUpdateSchema = erpModuleCreateSchema.partial().omit({ id: true }).strip();

// Governance approval schemas (never accept decisionSource or decidedById from client!)
const publishDecisionEnum = z.enum(["YES", "NO", "PENDING"]);
const publicStatusEnum = z.enum(["DELIVERED", "OFFERED", "IN_DEVELOPMENT"]);
const deliveryEnum = z.enum(["IN_HOUSE", "IN_HOUSE_OR_CONTRACTOR", "PARTNER", "PLANNED"]);
const platformClaimEnum = z.enum(["DELIVERED_EXPERIENCE", "CAN_IMPLEMENT", "NOT_OFFERED"]);

export const approvalUpdateSchema = z
  .object({
    publish: publishDecisionEnum,
    publicStatus: publicStatusEnum.nullable(),
    delivery: deliveryEnum.nullable(),
    evidence: z.string().trim().max(1000).nullable(),
    wordingApproved: z.boolean(),
    finalApproval: z.boolean(),
    reason: z.string().trim().min(3, "Provide a short approval reason").max(500),
  })
  .strip()
  .refine((v) => !(v.delivery === "PLANNED" && v.publicStatus !== "IN_DEVELOPMENT"), {
    message: "Planned delivery requires publicStatus = IN_DEVELOPMENT.",
  })
  .refine((v) => !(v.publish === "YES" && (!v.publicStatus || !v.delivery || !v.evidence || !v.wordingApproved || !v.finalApproval)), {
    message: "Publishing approval requires status, delivery, evidence, wordingApproved, and finalApproval.",
  });

export const platformApprovalUpdateSchema = z
  .object({
    publish: publishDecisionEnum,
    publicStatus: publicStatusEnum.nullable(),
    delivery: deliveryEnum.nullable(),
    evidence: z.string().trim().max(1000).nullable(),
    wordingApproved: z.boolean(),
    finalApproval: z.boolean(),
    canDeliver: z.boolean(),
    acceptingProjects: z.boolean(),
    claim: platformClaimEnum.nullable(),
    reason: z.string().trim().min(3).max(500),
  })
  .strip()
  .refine((v) => !(v.delivery === "PLANNED" && v.publicStatus !== "IN_DEVELOPMENT"), {
    message: "Planned delivery requires publicStatus = IN_DEVELOPMENT.",
  })
  .refine(
    (v) =>
      !(
        v.publish === "YES" &&
        (!v.publicStatus || !v.delivery || !v.evidence || !v.wordingApproved || !v.finalApproval || !v.claim)
      ),
    { message: "Platform YES approval requires status, delivery, evidence, wording, final approval, and claim." },
  );

export const claimGateUpdateSchema = z.object({
  isConfirmed: z.boolean(),
  evidenceNote: z.string().trim().max(1000).nullable(),
  reason: z.string().trim().min(3).max(500),
}).strip();

// SEO & Redirect schemas
export const seoUpdateSchema = z.object({
  metaTitle: z.string().trim().min(1).max(120),
  metaDescription: z.string().trim().max(320),
  focusKeyword: z.string().trim().max(120).nullable().optional(),
  secondaryKeywords: z.array(z.string().trim().min(1).max(120)).max(25).optional(),
  canonicalUrl: z.string().trim().max(300).nullable().optional(),
  allowIndexing: z.boolean().optional(),
  includeInSitemap: z.boolean().optional(),
  ogTitle: z.string().trim().max(120).nullable().optional(),
  ogDescription: z.string().trim().max(320).nullable().optional(),
  ogImageAssetId: z.string().trim().nullable().optional(),
  schemaType: z.enum(["WEB_PAGE", "SERVICE", "CONTACT_PAGE", "BLOG_POSTING", "ARTICLE"]).optional(),
  jsonLdOverride: z.record(z.unknown()).nullable().optional(),
  regionalTarget: z.enum(["GLOBAL", "INDIA", "UAE"]).optional(),
  regionalKeywords: z.array(z.string().trim().min(1).max(120)).max(25).optional(),
}).strip();

export const redirectSchema = z
  .object({
    sourcePath: safePathSchema,
    destinationPath: z.string().trim().max(300).nullable().optional(),
    statusCode: z.union([z.literal(301), z.literal(302), z.literal(307), z.literal(308), z.literal(410)]),
    isActive: z.boolean().default(true),
    note: z.string().trim().max(300).nullable().optional(),
  })
  .strip()
  .refine(
    (r) => {
      if (r.statusCode === 410) return r.destinationPath === null || r.destinationPath === undefined || r.destinationPath === "";
      if (!r.destinationPath) return false;
      const isRelative = r.destinationPath.startsWith("/") && !r.destinationPath.startsWith("//");
      const isHttps = r.destinationPath.startsWith("https://");
      if (!isRelative && !isHttps) return false;
      return r.sourcePath.toLowerCase() !== r.destinationPath.toLowerCase();
    },
    { message: "301/302/307/308 require a valid relative or https destination different from sourcePath; 410 must omit destination." },
  );

// FAQ & Navigation schemas
export const faqSchema = z.object({
  scope: z.enum(["HOME", "SERVICE", "PLATFORM", "INTEGRATION", "GENERAL"]),
  entryId: z.string().trim().nullable().optional(),
  question: z.string().trim().min(3).max(400),
  answer: z.string().trim().min(3).max(4000),
  requiredClaimKey: claimKeyEnum.nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  workflowStatus: workflowStatusEnum.default("PUBLISHED"),
}).strip();

export const navItemSchema = z.object({
  location: z.enum(["HEADER_PRIMARY", "MOBILE_EXTRA", "FOOTER_SERVICES", "FOOTER_COMPANY", "FOOTER_MARKETS", "FOOTER_LEGAL"]),
  label: z.string().trim().min(1).max(100),
  href: safePathSchema,
  linkedEntryId: z.string().trim().nullable().optional(),
  parentId: z.string().trim().nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  isVisible: z.boolean().default(true),
}).strip();

// Explicit update schemas without .default() so omitted fields never reset isVisible / sortOrder in Zod v3
export const faqUpdateSchema = z.object({
  scope: z.enum(["HOME", "SERVICE", "PLATFORM", "INTEGRATION", "GENERAL"]).optional(),
  entryId: z.string().trim().nullable().optional(),
  question: z.string().trim().min(3).max(400).optional(),
  answer: z.string().trim().min(3).max(4000).optional(),
  requiredClaimKey: claimKeyEnum.nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
  workflowStatus: workflowStatusEnum.optional(),
}).strip();

export const navItemUpdateSchema = z.object({
  location: z.enum(["HEADER_PRIMARY", "MOBILE_EXTRA", "FOOTER_SERVICES", "FOOTER_COMPANY", "FOOTER_MARKETS", "FOOTER_LEGAL"]).optional(),
  label: z.string().trim().min(1).max(100).optional(),
  href: safePathSchema.optional(),
  linkedEntryId: z.string().trim().nullable().optional(),
  parentId: z.string().trim().nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
  isVisible: z.boolean().optional(),
  applyToAllLocations: z.boolean().optional(),
}).strip();

export const reactivateUserSchema = z.object({
  role: roleEnum.optional(),
}).strip();

// Leads CRM schemas
export const leadUpdateSchema = z.object({
  status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "WON", "LOST", "SPAM"]).optional(),
  assignedToId: z.string().trim().nullable().optional(),
  nextFollowUpAt: z.string().datetime().nullable().optional(),
}).strip();

export const leadNoteSchema = z.object({
  body: z.string().trim().min(1).max(4000),
}).strip();

// Auth & User management schemas
export const loginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(128),
  totpCode: z.string().trim().max(20).optional(),
}).strip();

export const inviteUserSchema = z.object({
  email: z.string().trim().email().max(200),
  role: roleEnum,
}).strip();

export const acceptInviteSchema = z.object({
  token: z.string().trim().min(16).max(200),
  name: z.string().trim().min(1).max(120),
  password: z.string().min(12).max(128),
}).strip();

export const updateUserSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  role: roleEnum.optional(),
  isActive: z.boolean().optional(),
}).strip();

// Media metadata update schema
export const mediaUpdateSchema = z
  .object({
    altText: z.string().trim().max(300).nullable().optional(),
    isDecorative: z.boolean().optional(),
    caption: z.string().trim().max(500).nullable().optional(),
  })
  .strip();

// Settings schema (non-secret vs secret strictly separated)
export const siteSettingUpdateSchema = z.object({
  key: z.string().trim().min(2).max(120).regex(/^[a-z0-9._-]+$/i),
  valueJson: z.unknown(),
  description: z.string().trim().max(300).optional(),
}).strip();

export const secretSettingUpdateSchema = z.object({
  key: z.enum([
    "secret.resend_api_key",
    "secret.twenty_api_key",
    "secret.media_s3_access_key_id",
    "secret.media_s3_secret_access_key",
    "secret.meta_capi_access_token",
  ]),
  value: z.string().trim().min(1).max(2000),
  description: z.string().trim().max(300).optional(),
}).strip();

// Helper for stripping ownership fields on any arbitrary input (also tested directly in T-07)
export function stripProtectedFields<T extends Record<string, unknown>>(raw: T): Omit<T, "updatedById" | "createdById" | "decisionSource" | "decidedById" | "actorId"> {
  const clone = { ...raw };
  delete clone.updatedById;
  delete clone.createdById;
  delete clone.decisionSource;
  delete clone.decidedById;
  delete clone.actorId;
  return clone;
}
