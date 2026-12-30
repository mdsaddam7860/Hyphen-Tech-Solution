import { writeFileSync } from "node:fs";
import path from "node:path";
import {
  type ClaimKey,
  type ContentKind,
  type DeliveryModel,
  type NavLocation,
  type PlatformClaim,
  PrismaClient,
  type Prisma,
  type PublicServiceStatus,
  type PublishDecision,
  type RegionalTarget,
  type SchemaType,
  type WorkflowStatus,
} from "@prisma/client";
import { confirmedApprovals, type Decision, type PlatformDecision } from "../src/content/approvals";
import { confirmedClaims } from "../src/content/claims";
import { articles, caseStudies } from "../src/content/editorial";
import { consentTextVersion, countries } from "../src/content/enquiry";
import { staticHomeFaqs } from "../src/content/faqs";
import { industries, industryWorkflows } from "../src/content/industries";
import { integrations } from "../src/content/integrations";
import { legalPages, pages } from "../src/content/pages";
import { platforms } from "../src/content/platforms";
import { regions } from "../src/content/regions";
import { categories, erpSectors, homeCards, platformRecords, serviceRecords } from "../src/content/registry";
import { getServiceSeedDefs } from "../src/content/services";
import { site } from "../src/content/site";
import type { Entry } from "../src/content/types";

type RecordAction = "created" | "updated" | "unchanged" | "preserved_owner_decision" | "preserved_admin_edit";

type ManifestRecord = {
  table: string;
  naturalKey: string;
  sourceFile: string;
  ownershipMarker: "updatedById" | "decisionSource";
  adminEdited: boolean;
  action: RecordAction;
  extra?: Record<string, unknown>;
};

const prisma = new PrismaClient();

const records: ManifestRecord[] = [];
const tableTotals = new Map<string, number>();
const preservedOwnerDecisionByTable = new Map<string, number>();
const preservedAdminEditByTable = new Map<string, number>();
let createdCount = 0;
let updatedCount = 0;
let unchangedCount = 0;
let preservedOwnerDecisionCount = 0;
let preservedAdminEditCount = 0;
let approvalHistoryGenesisCount = 0;

function recordEvent(ev: ManifestRecord) {
  records.push(ev);
  tableTotals.set(ev.table, (tableTotals.get(ev.table) ?? 0) + 1);
  if (ev.action === "created") createdCount++;
  else if (ev.action === "updated") updatedCount++;
  else if (ev.action === "unchanged") unchangedCount++;
  else if (ev.action === "preserved_owner_decision") {
    preservedOwnerDecisionCount++;
    preservedOwnerDecisionByTable.set(ev.table, (preservedOwnerDecisionByTable.get(ev.table) ?? 0) + 1);
  } else if (ev.action === "preserved_admin_edit") {
    preservedAdminEditCount++;
    preservedAdminEditByTable.set(ev.table, (preservedAdminEditByTable.get(ev.table) ?? 0) + 1);
  }
}

function stableEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const mapPublish = (p: Decision["publish"] | undefined): PublishDecision =>
  p === "yes" ? "YES" : p === "no" ? "NO" : "PENDING";

const mapPublicStatus = (s: Decision["status"] | undefined): PublicServiceStatus | null =>
  s === "delivered" ? "DELIVERED" : s === "offered" ? "OFFERED" : s === "in-development" ? "IN_DEVELOPMENT" : null;

const mapDelivery = (d: Decision["delivery"] | undefined): DeliveryModel | null =>
  d === "in-house"
    ? "IN_HOUSE"
    : d === "in-house-or-contractor"
      ? "IN_HOUSE_OR_CONTRACTOR"
      : d === "partner"
        ? "PARTNER"
        : d === "planned"
          ? "PLANNED"
          : null;

const mapPlatformClaim = (c: PlatformDecision["claim"] | undefined): PlatformClaim | null =>
  c === "delivered-experience"
    ? "DELIVERED_EXPERIENCE"
    : c === "can-implement"
      ? "CAN_IMPLEMENT"
      : c === "not-offered"
        ? "NOT_OFFERED"
        : null;

const mapKind = (k: Entry["kind"]): ContentKind => {
  switch (k) {
    case "page": return "PAGE";
    case "service": return "SERVICE";
    case "platform": return "PLATFORM";
    case "integration": return "INTEGRATION";
    case "industry": return "INDUSTRY";
    case "region": return "REGION";
    case "article": return "ARTICLE";
    case "case-study": return "CASE_STUDY";
    case "legal": return "LEGAL";
  }
};

const mapSchemaType = (e: Entry): SchemaType => {
  if (e.kind === "service" || e.kind === "integration" || e.kind === "platform") return "SERVICE";
  if (e.kind === "article") return "BLOG_POSTING";
  if (e.kind === "case-study") return "ARTICLE";
  return e.path === "/contact" ? "CONTACT_PAGE" : "WEB_PAGE";
};

const mapRegionalTarget = (pathStr: string): RegionalTarget =>
  pathStr === "/india" ? "INDIA" : pathStr === "/uae" ? "UAE" : "GLOBAL";

const mapClaimKey = (k: "workingTerms" | "priorWork" | "toolkitLink"): ClaimKey =>
  k === "workingTerms" ? "WORKING_TERMS" : k === "priorWork" ? "PRIOR_WORK" : "TOOLKIT_LINK";

async function seed() {
  // 1. ServiceCategory (4 records) — guarded by updatedById
  for (let i = 0; i < categories.length; i++) {
    const c = categories[i]!;
    const existing = await prisma.serviceCategory.findUnique({ where: { id: c.id } });
    const data = { title: c.title, summary: c.summary, sortOrder: i + 1 };
    if (!existing) {
      await prisma.serviceCategory.create({ data: { id: c.id, ...data, updatedById: null } });
      recordEvent({ table: "ServiceCategory", naturalKey: c.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "created" });
    } else if (existing.updatedById !== null) {
      recordEvent({ table: "ServiceCategory", naturalKey: c.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: true, action: "preserved_admin_edit" });
    } else if (existing.title !== data.title || existing.summary !== data.summary || existing.sortOrder !== data.sortOrder) {
      await prisma.serviceCategory.update({ where: { id: c.id }, data });
      recordEvent({ table: "ServiceCategory", naturalKey: c.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "updated" });
    } else {
      recordEvent({ table: "ServiceCategory", naturalKey: c.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "unchanged" });
    }
  }

  // 2. HomeCard (6 records) — guarded by updatedById
  for (let i = 0; i < homeCards.length; i++) {
    const hc = homeCards[i]!;
    const existing = await prisma.homeCard.findUnique({ where: { id: hc.id } });
    const data = { title: hc.title, text: hc.text, href: hc.href, cta: hc.cta, serviceKeys: [...hc.services], sortOrder: i + 1 };
    if (!existing) {
      await prisma.homeCard.create({ data: { id: hc.id, ...data, updatedById: null } });
      recordEvent({ table: "HomeCard", naturalKey: hc.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "created" });
    } else if (existing.updatedById !== null) {
      recordEvent({ table: "HomeCard", naturalKey: hc.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: true, action: "preserved_admin_edit" });
    } else if (
      existing.title !== data.title ||
      existing.text !== data.text ||
      existing.href !== data.href ||
      existing.cta !== data.cta ||
      !stableEqual(existing.serviceKeys, data.serviceKeys) ||
      existing.sortOrder !== data.sortOrder
    ) {
      await prisma.homeCard.update({ where: { id: hc.id }, data });
      recordEvent({ table: "HomeCard", naturalKey: hc.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "updated" });
    } else {
      recordEvent({ table: "HomeCard", naturalKey: hc.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "unchanged" });
    }
  }

  // 3. ContentEntry + SeoMetadata (53 baseline records) — BOTH independently guarded by updatedById
  const serviceSeedDefs = getServiceSeedDefs();
  const entryIdByPath = new Map<string, string>();

  async function seedEntryAndSeo(params: {
    kind: ContentKind;
    slug: string;
    path: string;
    title: string;
    combinedTitle: string | null;
    label: string;
    summary: string;
    eyebrow: string | null;
    evidenceLabel: string | null;
    serviceKey: string | null;
    parentPath: string | null;
    relatedPaths: string[];
    blocksJson: unknown;
    workflowStatus: WorkflowStatus;
    contentUpdatedAt: string;
    requiredClaimKey: ClaimKey | null;
    requiredPlatformKeys: string[];
    inDevelopmentDefault: boolean;
    noSitemap: boolean;
    productNamesNote: boolean;
    sortOrder: number;
    seo: { metaTitle: string; metaDescription: string; allowIndexing: boolean; includeInSitemap: boolean; schemaType: SchemaType; regionalTarget: RegionalTarget };
    sourceFile: string;
  }) {
    const existing = await prisma.contentEntry.findUnique({ where: { path: params.path } });
    const entryData = {
      kind: params.kind,
      slug: params.slug,
      path: params.path,
      title: params.title,
      combinedTitle: params.combinedTitle,
      label: params.label,
      summary: params.summary,
      eyebrow: params.eyebrow,
      evidenceLabel: params.evidenceLabel,
      serviceKey: params.serviceKey,
      parentPath: params.parentPath,
      relatedPaths: params.relatedPaths,
      blocksJson: params.blocksJson as Prisma.InputJsonValue,
      workflowStatus: params.workflowStatus,
      publishedAt: params.workflowStatus === "PUBLISHED" ? new Date(`${params.contentUpdatedAt}T00:00:00.000Z`) : null,
      contentUpdatedAt: params.contentUpdatedAt,
      requiredClaimKey: params.requiredClaimKey,
      requiredPlatformKeys: params.requiredPlatformKeys,
      inDevelopmentDefault: params.inDevelopmentDefault,
      noSitemap: params.noSitemap,
      productNamesNote: params.productNamesNote,
      sortOrder: params.sortOrder,
    };

    let entryId: string;
    if (!existing) {
      const created = await prisma.contentEntry.create({ data: { ...entryData, updatedById: null } });
      entryId = created.id;
      recordEvent({ table: "ContentEntry", naturalKey: params.path, sourceFile: params.sourceFile, ownershipMarker: "updatedById", adminEdited: false, action: "created" });
    } else if (existing.updatedById !== null) {
      entryId = existing.id;
      recordEvent({ table: "ContentEntry", naturalKey: params.path, sourceFile: params.sourceFile, ownershipMarker: "updatedById", adminEdited: true, action: "preserved_admin_edit" });
    } else if (
      existing.title !== entryData.title ||
      existing.combinedTitle !== entryData.combinedTitle ||
      existing.summary !== entryData.summary ||
      existing.workflowStatus !== entryData.workflowStatus ||
      !stableEqual(existing.blocksJson, params.blocksJson)
    ) {
      await prisma.contentEntry.update({ where: { id: existing.id }, data: entryData });
      entryId = existing.id;
      recordEvent({ table: "ContentEntry", naturalKey: params.path, sourceFile: params.sourceFile, ownershipMarker: "updatedById", adminEdited: false, action: "updated" });
    } else {
      entryId = existing.id;
      recordEvent({ table: "ContentEntry", naturalKey: params.path, sourceFile: params.sourceFile, ownershipMarker: "updatedById", adminEdited: false, action: "unchanged" });
    }
    entryIdByPath.set(params.path, entryId);

    // SeoMetadata independently protected by SeoMetadata.updatedById !== null
    const existingSeo = await prisma.seoMetadata.findUnique({ where: { entryId } });
    if (!existingSeo) {
      await prisma.seoMetadata.create({ data: { entryId, ...params.seo, updatedById: null } });
      recordEvent({
        table: "SeoMetadata",
        naturalKey: params.path,
        sourceFile: params.sourceFile,
        ownershipMarker: "updatedById",
        adminEdited: false,
        action: "created",
        extra: { allowIndexing: params.seo.allowIndexing, includeInSitemap: params.seo.includeInSitemap, schemaType: params.seo.schemaType },
      });
    } else if (existingSeo.updatedById !== null) {
      recordEvent({ table: "SeoMetadata", naturalKey: params.path, sourceFile: params.sourceFile, ownershipMarker: "updatedById", adminEdited: true, action: "preserved_admin_edit" });
    } else if (
      existingSeo.metaTitle !== params.seo.metaTitle ||
      existingSeo.metaDescription !== params.seo.metaDescription ||
      existingSeo.allowIndexing !== params.seo.allowIndexing ||
      existingSeo.includeInSitemap !== params.seo.includeInSitemap ||
      existingSeo.schemaType !== params.seo.schemaType ||
      existingSeo.regionalTarget !== params.seo.regionalTarget
    ) {
      await prisma.seoMetadata.update({ where: { id: existingSeo.id }, data: params.seo });
      recordEvent({ table: "SeoMetadata", naturalKey: params.path, sourceFile: params.sourceFile, ownershipMarker: "updatedById", adminEdited: false, action: "updated" });
    } else {
      recordEvent({ table: "SeoMetadata", naturalKey: params.path, sourceFile: params.sourceFile, ownershipMarker: "updatedById", adminEdited: false, action: "unchanged" });
    }
  }

  let orderCounter = 1;
  const seedFromEntry = async (e: Entry, sourceFile: string, evidenceLabel: string | null = null) => {
    const slug = e.path === "/" ? "home" : e.path.split("/").filter(Boolean).join("-");
    await seedEntryAndSeo({
      kind: mapKind(e.kind),
      slug,
      path: e.path,
      title: e.title,
      combinedTitle: null,
      label: e.label,
      summary: e.summary,
      eyebrow: e.eyebrow ?? null,
      evidenceLabel,
      serviceKey: e.serviceKey ?? null,
      parentPath: e.parent ?? null,
      relatedPaths: e.related ?? [],
      blocksJson: e.blocks,
      workflowStatus: e.status === "published" ? "PUBLISHED" : "DRAFT",
      contentUpdatedAt: e.updatedAt,
      requiredClaimKey: e.requires ? mapClaimKey(e.requires) : null,
      requiredPlatformKeys: e.platforms ?? [],
      inDevelopmentDefault: Boolean(e.inDevelopment),
      noSitemap: Boolean(e.noSitemap),
      productNamesNote: Boolean(e.productNames),
      sortOrder: orderCounter++,
      seo: {
        metaTitle: e.seo.title,
        metaDescription: e.seo.description,
        allowIndexing: !e.seo.noindex,
        includeInSitemap: !e.noSitemap && !e.seo.noindex,
        schemaType: mapSchemaType(e),
        regionalTarget: mapRegionalTarget(e.path),
      },
      sourceFile,
    });
  };

  for (const e of pages) await seedFromEntry(e, "src/content/pages.ts");
  for (const def of serviceSeedDefs) {
    await seedEntryAndSeo({
      kind: "SERVICE",
      slug: def.slug,
      path: def.path,
      title: def.title,
      combinedTitle: def.combinedTitle,
      label: def.label,
      summary: def.summary,
      eyebrow: def.eyebrow,
      evidenceLabel: null,
      serviceKey: def.serviceKey,
      parentPath: def.parent ?? null,
      relatedPaths: def.related,
      blocksJson: def.blocks,
      // All 22 service entries have finalized editorial copy; unapproved services remain 404 via ServiceApproval.publish = PENDING
      workflowStatus: "PUBLISHED",
      contentUpdatedAt: def.updatedAt,
      requiredClaimKey: null,
      requiredPlatformKeys: [],
      inDevelopmentDefault: def.inDevelopmentDefault,
      noSitemap: def.noSitemap,
      productNamesNote: def.productNames,
      sortOrder: orderCounter++,
      seo: {
        metaTitle: def.seoTitle,
        metaDescription: def.seoDescription,
        allowIndexing: true,
        includeInSitemap: !def.noSitemap,
        schemaType: "SERVICE",
        regionalTarget: "GLOBAL",
      },
      sourceFile: "src/content/services.ts",
    });
  }
  for (const e of platforms) await seedFromEntry(e, "src/content/platforms.ts");
  for (const e of integrations) await seedFromEntry(e, "src/content/integrations.ts");
  for (const e of industries) await seedFromEntry(e, "src/content/industries.ts");
  for (const e of regions) await seedFromEntry(e, "src/content/regions.ts");
  for (const e of articles) await seedFromEntry(e, "src/content/editorial.ts");
  for (const e of caseStudies) await seedFromEntry(e, "src/content/editorial.ts", e.evidence);
  for (const e of legalPages) await seedFromEntry(e, "src/content/pages.ts");

  // 4. ServiceCatalogItem (33) — Option 1 updatedById guard; NEVER touches paired ServiceApproval!
  for (let i = 0; i < serviceRecords.length; i++) {
    const r = serviceRecords[i]!;
    const entryId = entryIdByPath.get(`/services/${r.slug}`) ?? null;
    const data = {
      categoryId: r.category,
      pageSlug: r.slug,
      entryId,
      anchor: r.anchor ?? null,
      title: r.title,
      navLabel: r.navLabel,
      summary: r.summary,
      inDevelopmentFlag: Boolean(r.inDevelopment),
      showInNav: r.show.nav,
      showOnHomepage: r.show.homepage,
      showInSitemap: r.show.sitemap,
      regions: [...r.regions],
      sortOrder: i + 1,
    };
    const existing = await prisma.serviceCatalogItem.findUnique({ where: { id: r.id } });
    if (!existing) {
      await prisma.serviceCatalogItem.create({ data: { id: r.id, ...data, updatedById: null } });
      recordEvent({ table: "ServiceCatalogItem", naturalKey: r.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "created" });
    } else if (existing.updatedById !== null) {
      recordEvent({ table: "ServiceCatalogItem", naturalKey: r.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: true, action: "preserved_admin_edit" });
    } else if (
      existing.categoryId !== data.categoryId ||
      existing.pageSlug !== data.pageSlug ||
      existing.anchor !== data.anchor ||
      existing.title !== data.title ||
      existing.navLabel !== data.navLabel ||
      existing.summary !== data.summary ||
      existing.showInNav !== data.showInNav ||
      existing.showOnHomepage !== data.showOnHomepage ||
      existing.showInSitemap !== data.showInSitemap ||
      existing.sortOrder !== data.sortOrder
    ) {
      await prisma.serviceCatalogItem.update({ where: { id: r.id }, data });
      recordEvent({ table: "ServiceCatalogItem", naturalKey: r.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "updated" });
    } else {
      recordEvent({ table: "ServiceCatalogItem", naturalKey: r.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "unchanged" });
    }

    // Separate ServiceApproval (19 confirmed, 14 PENDING) — NEVER overwritten if decisionSource === ADMIN_UI
    const dec = confirmedApprovals.services[r.id];
    const apprData = {
      publish: mapPublish(dec?.publish),
      publicStatus: mapPublicStatus(dec?.status),
      delivery: mapDelivery(dec?.delivery),
      evidence: dec?.evidence ?? null,
      wordingApproved: Boolean(dec?.wordingApproved),
      finalApproval: Boolean(dec?.finalApproval),
    };
    const existingAppr = await prisma.serviceApproval.findUnique({ where: { serviceKey: r.id } });
    if (!existingAppr) {
      const created = await prisma.serviceApproval.create({
        data: { serviceKey: r.id, ...apprData, decisionSource: "SEED_BASELINE" },
      });
      await prisma.approvalHistory.create({
        data: {
          targetType: "SERVICE",
          targetKey: r.id,
          newStateJson: { publish: created.publish, publicStatus: created.publicStatus, wordingApproved: created.wordingApproved, finalApproval: created.finalApproval, decisionSource: "SEED_BASELINE" },
          reason: "Initial baseline seed from src/content/approvals.ts",
        },
      });
      approvalHistoryGenesisCount++;
      recordEvent({ table: "ServiceApproval", naturalKey: r.id, sourceFile: "src/content/approvals.ts", ownershipMarker: "decisionSource", adminEdited: false, action: "created", extra: { publish: created.publish, publicStatus: created.publicStatus, deliveryRecorded: Boolean(created.delivery) } });
    } else if (existingAppr.decisionSource === "ADMIN_UI") {
      recordEvent({ table: "ServiceApproval", naturalKey: r.id, sourceFile: "src/content/approvals.ts", ownershipMarker: "decisionSource", adminEdited: true, action: "preserved_owner_decision" });
    } else if (
      existingAppr.publish !== apprData.publish ||
      existingAppr.publicStatus !== apprData.publicStatus ||
      existingAppr.delivery !== apprData.delivery ||
      existingAppr.evidence !== apprData.evidence ||
      existingAppr.wordingApproved !== apprData.wordingApproved ||
      existingAppr.finalApproval !== apprData.finalApproval
    ) {
      await prisma.serviceApproval.update({ where: { id: existingAppr.id }, data: apprData });
      await prisma.approvalHistory.create({
        data: {
          targetType: "SERVICE",
          targetKey: r.id,
          previousStateJson: { publish: existingAppr.publish, publicStatus: existingAppr.publicStatus },
          newStateJson: { publish: apprData.publish, publicStatus: apprData.publicStatus },
          reason: "Baseline reconciliation from src/content/approvals.ts",
        },
      });
      recordEvent({ table: "ServiceApproval", naturalKey: r.id, sourceFile: "src/content/approvals.ts", ownershipMarker: "decisionSource", adminEdited: false, action: "updated" });
    } else {
      recordEvent({ table: "ServiceApproval", naturalKey: r.id, sourceFile: "src/content/approvals.ts", ownershipMarker: "decisionSource", adminEdited: false, action: "unchanged" });
    }
  }

  // 5. PlatformCatalogItem (10) + PlatformApproval (5 confirmed, 5 PENDING)
  for (let i = 0; i < platformRecords.length; i++) {
    const p = platformRecords[i]!;
    const entryId = entryIdByPath.get(`/platforms/${p.id}`) ?? null;
    const data = { name: p.name, text: p.text, href: p.href, entryId, sortOrder: i + 1 };
    const existing = await prisma.platformCatalogItem.findUnique({ where: { id: p.id } });
    if (!existing) {
      await prisma.platformCatalogItem.create({ data: { id: p.id, ...data, updatedById: null } });
      recordEvent({ table: "PlatformCatalogItem", naturalKey: p.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "created" });
    } else if (existing.updatedById !== null) {
      recordEvent({ table: "PlatformCatalogItem", naturalKey: p.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: true, action: "preserved_admin_edit" });
    } else if (existing.name !== data.name || existing.text !== data.text || existing.href !== data.href || existing.sortOrder !== data.sortOrder) {
      await prisma.platformCatalogItem.update({ where: { id: p.id }, data });
      recordEvent({ table: "PlatformCatalogItem", naturalKey: p.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "updated" });
    } else {
      recordEvent({ table: "PlatformCatalogItem", naturalKey: p.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "unchanged" });
    }

    const dec = confirmedApprovals.platforms[p.id];
    const apprData = {
      publish: mapPublish(dec?.publish),
      publicStatus: mapPublicStatus(dec?.status),
      delivery: mapDelivery(dec?.delivery),
      evidence: dec?.evidence ?? null,
      wordingApproved: Boolean(dec?.wordingApproved),
      finalApproval: Boolean(dec?.finalApproval),
      canDeliver: Boolean(dec?.canDeliver),
      acceptingProjects: Boolean(dec?.acceptingProjects),
      claim: mapPlatformClaim(dec?.claim),
    };
    const existingAppr = await prisma.platformApproval.findUnique({ where: { platformKey: p.id } });
    if (!existingAppr) {
      const created = await prisma.platformApproval.create({ data: { platformKey: p.id, ...apprData, decisionSource: "SEED_BASELINE" } });
      await prisma.approvalHistory.create({
        data: {
          targetType: "PLATFORM",
          targetKey: p.id,
          newStateJson: { publish: created.publish, claim: created.claim, decisionSource: "SEED_BASELINE" },
          reason: "Initial baseline seed from src/content/approvals.ts",
        },
      });
      approvalHistoryGenesisCount++;
      recordEvent({ table: "PlatformApproval", naturalKey: p.id, sourceFile: "src/content/approvals.ts", ownershipMarker: "decisionSource", adminEdited: false, action: "created", extra: { publish: created.publish, claim: created.claim, deliveryRecorded: Boolean(created.delivery) } });
    } else if (existingAppr.decisionSource === "ADMIN_UI") {
      recordEvent({ table: "PlatformApproval", naturalKey: p.id, sourceFile: "src/content/approvals.ts", ownershipMarker: "decisionSource", adminEdited: true, action: "preserved_owner_decision" });
    } else if (
      existingAppr.publish !== apprData.publish ||
      existingAppr.publicStatus !== apprData.publicStatus ||
      existingAppr.claim !== apprData.claim ||
      existingAppr.canDeliver !== apprData.canDeliver ||
      existingAppr.acceptingProjects !== apprData.acceptingProjects
    ) {
      await prisma.platformApproval.update({ where: { id: existingAppr.id }, data: apprData });
      await prisma.approvalHistory.create({
        data: {
          targetType: "PLATFORM",
          targetKey: p.id,
          previousStateJson: { publish: existingAppr.publish, claim: existingAppr.claim },
          newStateJson: { publish: apprData.publish, claim: apprData.claim },
          reason: "Baseline reconciliation from src/content/approvals.ts",
        },
      });
      recordEvent({ table: "PlatformApproval", naturalKey: p.id, sourceFile: "src/content/approvals.ts", ownershipMarker: "decisionSource", adminEdited: false, action: "updated" });
    } else {
      recordEvent({ table: "PlatformApproval", naturalKey: p.id, sourceFile: "src/content/approvals.ts", ownershipMarker: "decisionSource", adminEdited: false, action: "unchanged" });
    }
  }

  // 6. ErpSector (3) + ErpModule (12) + ErpModuleApproval (0 confirmed, 12 PENDING)
  for (let sIdx = 0; sIdx < erpSectors.length; sIdx++) {
    const sec = erpSectors[sIdx]!;
    const existingSec = await prisma.erpSector.findUnique({ where: { id: sec.id } });
    if (!existingSec) {
      await prisma.erpSector.create({ data: { id: sec.id, name: sec.name, care: sec.care, sortOrder: sIdx + 1, updatedById: null } });
      recordEvent({ table: "ErpSector", naturalKey: sec.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "created" });
    } else if (existingSec.updatedById !== null) {
      recordEvent({ table: "ErpSector", naturalKey: sec.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: true, action: "preserved_admin_edit" });
    } else if (existingSec.name !== sec.name || existingSec.care !== sec.care || existingSec.sortOrder !== sIdx + 1) {
      await prisma.erpSector.update({ where: { id: sec.id }, data: { name: sec.name, care: sec.care, sortOrder: sIdx + 1 } });
      recordEvent({ table: "ErpSector", naturalKey: sec.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "updated" });
    } else {
      recordEvent({ table: "ErpSector", naturalKey: sec.id, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "unchanged" });
    }

    for (let mIdx = 0; mIdx < sec.modules.length; mIdx++) {
      const [modId, modTitle, modDesc] = sec.modules[mIdx]!;
      const existingMod = await prisma.erpModule.findUnique({ where: { id: modId } });
      if (!existingMod) {
        await prisma.erpModule.create({ data: { id: modId, sectorId: sec.id, title: modTitle, description: modDesc, sortOrder: mIdx + 1, updatedById: null } });
        recordEvent({ table: "ErpModule", naturalKey: modId, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "created" });
      } else if (existingMod.updatedById !== null) {
        recordEvent({ table: "ErpModule", naturalKey: modId, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: true, action: "preserved_admin_edit" });
      } else if (existingMod.sectorId !== sec.id || existingMod.title !== modTitle || existingMod.description !== modDesc || existingMod.sortOrder !== mIdx + 1) {
        await prisma.erpModule.update({ where: { id: modId }, data: { sectorId: sec.id, title: modTitle, description: modDesc, sortOrder: mIdx + 1 } });
        recordEvent({ table: "ErpModule", naturalKey: modId, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "updated" });
      } else {
        recordEvent({ table: "ErpModule", naturalKey: modId, sourceFile: "src/content/registry.ts", ownershipMarker: "updatedById", adminEdited: false, action: "unchanged" });
      }

      const dec = confirmedApprovals.erpModules[modId];
      const apprData = {
        publish: mapPublish(dec?.publish),
        publicStatus: mapPublicStatus(dec?.status),
        delivery: mapDelivery(dec?.delivery),
        evidence: dec?.evidence ?? null,
        wordingApproved: Boolean(dec?.wordingApproved),
        finalApproval: Boolean(dec?.finalApproval),
      };
      const existingAppr = await prisma.erpModuleApproval.findUnique({ where: { moduleKey: modId } });
      if (!existingAppr) {
        const created = await prisma.erpModuleApproval.create({ data: { moduleKey: modId, ...apprData, decisionSource: "SEED_BASELINE" } });
        await prisma.approvalHistory.create({
          data: {
            targetType: "ERP_MODULE",
            targetKey: modId,
            newStateJson: { publish: created.publish, decisionSource: "SEED_BASELINE" },
            reason: "Initial baseline seed from src/content/approvals.ts",
          },
        });
        approvalHistoryGenesisCount++;
        recordEvent({ table: "ErpModuleApproval", naturalKey: modId, sourceFile: "src/content/approvals.ts", ownershipMarker: "decisionSource", adminEdited: false, action: "created" });
      } else if (existingAppr.decisionSource === "ADMIN_UI") {
        recordEvent({ table: "ErpModuleApproval", naturalKey: modId, sourceFile: "src/content/approvals.ts", ownershipMarker: "decisionSource", adminEdited: true, action: "preserved_owner_decision" });
      } else if (existingAppr.publish !== apprData.publish || existingAppr.publicStatus !== apprData.publicStatus) {
        await prisma.erpModuleApproval.update({ where: { id: existingAppr.id }, data: apprData });
        recordEvent({ table: "ErpModuleApproval", naturalKey: modId, sourceFile: "src/content/approvals.ts", ownershipMarker: "decisionSource", adminEdited: false, action: "updated" });
      } else {
        recordEvent({ table: "ErpModuleApproval", naturalKey: modId, sourceFile: "src/content/approvals.ts", ownershipMarker: "decisionSource", adminEdited: false, action: "unchanged" });
      }
    }
  }

  // 7. ClaimGate (3 unconfirmed records)
  const claimDefs: { key: ClaimKey; label: string; description: string; isConfirmed: boolean }[] = [
    { key: "WORKING_TERMS", label: "Working terms (workingTerms)", description: "Q4: written quote, milestone billing, source code handover", isConfirmed: confirmedClaims.workingTerms },
    { key: "PRIOR_WORK", label: "Prior work (priorWork)", description: "Q5: permission to describe the three delivered flows", isConfirmed: confirmedClaims.priorWork },
    { key: "TOOLKIT_LINK", label: "Toolkit link (toolkitLink)", description: "Q5: may the personal-name npm toolkit be linked", isConfirmed: confirmedClaims.toolkitLink },
  ];
  for (const cg of claimDefs) {
    const existing = await prisma.claimGate.findUnique({ where: { key: cg.key } });
    if (!existing) {
      const created = await prisma.claimGate.create({ data: { key: cg.key, label: cg.label, description: cg.description, isConfirmed: cg.isConfirmed, decisionSource: "SEED_BASELINE" } });
      await prisma.approvalHistory.create({
        data: {
          targetType: "CLAIM_GATE",
          targetKey: cg.key,
          newStateJson: { isConfirmed: created.isConfirmed, decisionSource: "SEED_BASELINE" },
          reason: "Initial baseline seed from src/content/claims.ts",
        },
      });
      approvalHistoryGenesisCount++;
      recordEvent({ table: "ClaimGate", naturalKey: cg.key, sourceFile: "src/content/claims.ts", ownershipMarker: "decisionSource", adminEdited: false, action: "created" });
    } else if (existing.decisionSource === "ADMIN_UI") {
      recordEvent({ table: "ClaimGate", naturalKey: cg.key, sourceFile: "src/content/claims.ts", ownershipMarker: "decisionSource", adminEdited: true, action: "preserved_owner_decision" });
    } else if (existing.isConfirmed !== cg.isConfirmed || existing.label !== cg.label || existing.description !== cg.description) {
      await prisma.claimGate.update({ where: { key: cg.key }, data: { label: cg.label, description: cg.description, isConfirmed: cg.isConfirmed } });
      recordEvent({ table: "ClaimGate", naturalKey: cg.key, sourceFile: "src/content/claims.ts", ownershipMarker: "decisionSource", adminEdited: false, action: "updated" });
    } else {
      recordEvent({ table: "ClaimGate", naturalKey: cg.key, sourceFile: "src/content/claims.ts", ownershipMarker: "decisionSource", adminEdited: false, action: "unchanged" });
    }
  }

  // 8. IndustryWorkflow (6)
  for (let i = 0; i < industryWorkflows.length; i++) {
    const w = industryWorkflows[i]!;
    const existing = await prisma.industryWorkflow.findUnique({ where: { slug: w.slug } });
    if (!existing) {
      await prisma.industryWorkflow.create({ data: { slug: w.slug, name: w.name, text: w.text, care: w.care, sortOrder: i + 1, updatedById: null } });
      recordEvent({ table: "IndustryWorkflow", naturalKey: w.slug, sourceFile: "src/content/industries.ts", ownershipMarker: "updatedById", adminEdited: false, action: "created" });
    } else if (existing.updatedById !== null) {
      recordEvent({ table: "IndustryWorkflow", naturalKey: w.slug, sourceFile: "src/content/industries.ts", ownershipMarker: "updatedById", adminEdited: true, action: "preserved_admin_edit" });
    } else if (existing.name !== w.name || existing.text !== w.text || existing.care !== w.care || existing.sortOrder !== i + 1) {
      await prisma.industryWorkflow.update({ where: { slug: w.slug }, data: { name: w.name, text: w.text, care: w.care, sortOrder: i + 1 } });
      recordEvent({ table: "IndustryWorkflow", naturalKey: w.slug, sourceFile: "src/content/industries.ts", ownershipMarker: "updatedById", adminEdited: false, action: "updated" });
    } else {
      recordEvent({ table: "IndustryWorkflow", naturalKey: w.slug, sourceFile: "src/content/industries.ts", ownershipMarker: "updatedById", adminEdited: false, action: "unchanged" });
    }
  }

  // 9. FaqItem (5 HOME FAQs — 4 general + 1 WORKING_TERMS-gated)
  const allHomeFaqs = staticHomeFaqs(true);

  for (let i = 0; i < allHomeFaqs.length; i++) {
    const fq = allHomeFaqs[i]!;
    const reqClaim: ClaimKey | null = fq.question === "How is a project priced?" ? "WORKING_TERMS" : null;
    const existing = await prisma.faqItem.findUnique({ where: { scope_question: { scope: "HOME", question: fq.question } } });
    if (!existing) {
      await prisma.faqItem.create({ data: { scope: "HOME", question: fq.question, answer: fq.answer, requiredClaimKey: reqClaim, sortOrder: i + 1, workflowStatus: "PUBLISHED", updatedById: null } });
      recordEvent({ table: "FaqItem", naturalKey: `HOME:${fq.question}`, sourceFile: "src/content/faqs.ts", ownershipMarker: "updatedById", adminEdited: false, action: "created" });
    } else if (existing.updatedById !== null) {
      recordEvent({ table: "FaqItem", naturalKey: `HOME:${fq.question}`, sourceFile: "src/content/faqs.ts", ownershipMarker: "updatedById", adminEdited: true, action: "preserved_admin_edit" });
    } else if (existing.answer !== fq.answer || existing.requiredClaimKey !== reqClaim || existing.sortOrder !== i + 1) {
      await prisma.faqItem.update({ where: { id: existing.id }, data: { answer: fq.answer, requiredClaimKey: reqClaim, sortOrder: i + 1 } });
      recordEvent({ table: "FaqItem", naturalKey: `HOME:${fq.question}`, sourceFile: "src/content/faqs.ts", ownershipMarker: "updatedById", adminEdited: false, action: "updated" });
    } else {
      recordEvent({ table: "FaqItem", naturalKey: `HOME:${fq.question}`, sourceFile: "src/content/faqs.ts", ownershipMarker: "updatedById", adminEdited: false, action: "unchanged" });
    }
  }

  // 10. NavigationItem (34 records across 6 locations)
  const navDefs: [NavLocation, [string, string][]][] = [
    ["HEADER_PRIMARY", [["/platforms", "Platforms"], ["/integrations", "Integrations"], ["/industries", "Industries"], ["/blog", "Blog"], ["/case-studies", "Case studies"], ["/about", "About"]]],
    ["MOBILE_EXTRA", [["/services", "All services"], ["/integrations", "Integrations"], ["/platforms", "Platforms"], ["/industries", "Industries"], ["/about", "About"], ["/uae", "United Arab Emirates"], ["/india", "India"], ["/blog", "Blog"], ["/case-studies", "Case studies"]]],
    ["FOOTER_SERVICES", [["/services", "All services"], ["/services/crm-erp-integration", "CRM and ERP integration"], ["/integrations/hubspot-netsuite", "HubSpot and NetSuite"]]],
    ["FOOTER_COMPANY", [["/about", "About"], ["/platforms", "Platforms"], ["/integrations", "Integrations"], ["/integrations/hubspot", "HubSpot integrations"], ["/industries", "Industries"], ["/blog", "Blog"], ["/case-studies", "Case studies"], ["/contact", "Contact"]]],
    ["FOOTER_MARKETS", [["/uae", "United Arab Emirates"], ["/india", "India"]]],
    ["FOOTER_LEGAL", [["/privacy-policy", "Privacy"], ["/terms", "Terms"], ["/refund-cancellation", "Refunds"], ["/cookie-policy", "Cookies"], ["/disclaimer", "Disclaimer"], ["/accessibility", "Accessibility"]]],
  ];

  for (const [location, items] of navDefs) {
    for (let i = 0; i < items.length; i++) {
      const [href, label] = items[i]!;
      const linkedEntryId = entryIdByPath.get(href) ?? null;
      const existing = await prisma.navigationItem.findUnique({ where: { location_href: { location, href } } });
      if (!existing) {
        await prisma.navigationItem.create({ data: { location, href, label, linkedEntryId, sortOrder: i + 1, isVisible: true, updatedById: null } });
        recordEvent({ table: "NavigationItem", naturalKey: `${location}:${href}`, sourceFile: "src/lib/nav.ts", ownershipMarker: "updatedById", adminEdited: false, action: "created" });
      } else if (existing.updatedById !== null) {
        recordEvent({ table: "NavigationItem", naturalKey: `${location}:${href}`, sourceFile: "src/lib/nav.ts", ownershipMarker: "updatedById", adminEdited: true, action: "preserved_admin_edit" });
      } else if (existing.label !== label || existing.sortOrder !== i + 1 || existing.linkedEntryId !== linkedEntryId) {
        await prisma.navigationItem.update({ where: { id: existing.id }, data: { label, sortOrder: i + 1, linkedEntryId } });
        recordEvent({ table: "NavigationItem", naturalKey: `${location}:${href}`, sourceFile: "src/lib/nav.ts", ownershipMarker: "updatedById", adminEdited: false, action: "updated" });
      } else {
        recordEvent({ table: "NavigationItem", naturalKey: `${location}:${href}`, sourceFile: "src/lib/nav.ts", ownershipMarker: "updatedById", adminEdited: false, action: "unchanged" });
      }
    }
  }

  // 11. SiteSetting (11 non-secret baseline keys)
  const settingsDefs: { key: string; valueJson: Prisma.InputJsonValue; description: string; sourceFile: string }[] = [
    { key: "site.name", valueJson: site.name, description: "Company display name", sourceFile: "src/content/site.ts" },
    { key: "site.tagline", valueJson: site.tagline, description: "Hero/OG tagline", sourceFile: "src/content/site.ts" },
    { key: "site.description", valueJson: site.description, description: "Default site meta description", sourceFile: "src/content/site.ts" },
    { key: "site.email", valueJson: site.email, description: "Public contact email", sourceFile: "src/content/site.ts" },
    { key: "site.phones", valueJson: site.phones, description: "Public phone numbers", sourceFile: "src/content/site.ts" },
    { key: "site.whatsapp", valueJson: site.whatsapp, description: "WhatsApp contact URL", sourceFile: "src/content/site.ts" },
    { key: "site.locations", valueJson: site.locations, description: "Region-level office locations", sourceFile: "src/content/site.ts" },
    { key: "site.bookingUrl", valueJson: site.bookingUrl, description: "Optional booking link", sourceFile: "src/content/site.ts" },
    { key: "site.toolkitUrl", valueJson: site.toolkitUrl, description: "Open-source HubSpot toolkit npm URL", sourceFile: "src/content/site.ts" },
    { key: "enquiry.countries", valueJson: countries, description: "Contact form country dropdown options", sourceFile: "src/content/enquiry.ts" },
    { key: "enquiry.consentTextVersion", valueJson: consentTextVersion, description: "Active contact consent wording version", sourceFile: "src/content/enquiry.ts" },
  ];

  for (const s of settingsDefs) {
    const existing = await prisma.siteSetting.findUnique({ where: { key: s.key } });
    if (!existing) {
      await prisma.siteSetting.create({ data: { key: s.key, valueJson: s.valueJson, isSecret: false, description: s.description, updatedById: null } });
      recordEvent({ table: "SiteSetting", naturalKey: s.key, sourceFile: s.sourceFile, ownershipMarker: "updatedById", adminEdited: false, action: "created" });
    } else if (existing.updatedById !== null) {
      recordEvent({ table: "SiteSetting", naturalKey: s.key, sourceFile: s.sourceFile, ownershipMarker: "updatedById", adminEdited: true, action: "preserved_admin_edit" });
    } else if (!stableEqual(existing.valueJson, s.valueJson)) {
      await prisma.siteSetting.update({ where: { key: s.key }, data: { valueJson: s.valueJson } });
      recordEvent({ table: "SiteSetting", naturalKey: s.key, sourceFile: s.sourceFile, ownershipMarker: "updatedById", adminEdited: false, action: "updated" });
    } else {
      recordEvent({ table: "SiteSetting", naturalKey: s.key, sourceFile: s.sourceFile, ownershipMarker: "updatedById", adminEdited: false, action: "unchanged" });
    }
  }

  // Emit dynamically computed manifest report (ZERO hardcoded counters!)
  const tablesObj = Object.fromEntries([...tableTotals.entries()].sort(([a], [b]) => a.localeCompare(b)));
  const physicalBaselineStateRows = [...tableTotals.values()].reduce((acc, n) => acc + n, 0);
  const report = {
    schemaVersion: 3,
    generatedAt: new Date().toISOString(),
    sourceFiles: [...new Set(records.map((r) => r.sourceFile))].sort(),
    counts: {
      processedBaselineStateRows: physicalBaselineStateRows,
      approvalHistoryGenesisRowsCreated: approvalHistoryGenesisCount,
      totalInsertsThisRun: createdCount + approvalHistoryGenesisCount,
      actions: {
        created: createdCount,
        updated: updatedCount,
        unchanged: unchangedCount,
        preservedOwnerDecision: preservedOwnerDecisionCount,
        preservedAdminEdit: preservedAdminEditCount,
        preservedOwnerDecisionByTable: Object.fromEntries(preservedOwnerDecisionByTable.entries()),
        preservedAdminEditByTable: Object.fromEntries(preservedAdminEditByTable.entries()),
      },
      tables: tablesObj,
    },
    records,
  };

  const reportPath = path.resolve("prisma/seed-manifest.report.json");
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  console.log(`[seed] Completed. processed=${physicalBaselineStateRows}, created=${createdCount}, updated=${updatedCount}, unchanged=${unchangedCount}, preservedOwner=${preservedOwnerDecisionCount}, preservedAdmin=${preservedAdminEditCount}, genesisHistory=${approvalHistoryGenesisCount}`);
  console.log(`[seed] Report written to ${reportPath}`);
}

seed()
  .catch((err) => {
    console.error("[seed] FAILED:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
