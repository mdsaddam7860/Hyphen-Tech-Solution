import "server-only";
import { cache } from "react";
import type { ClaimKey, ContentKind, NavLocation, Prisma, WorkflowStatus } from "@prisma/client";
import { confirmedApprovals, type Decision, type PlatformDecision } from "@/content/approvals";
import { confirmedClaims as fileConfirmedClaims } from "@/content/claims";
import { articles as fileArticles, caseStudies as fileCaseStudies } from "@/content/editorial";
import { countries as fileCountries, consentTextVersion as fileConsentVersion } from "@/content/enquiry";
import { staticHomeFaqs } from "@/content/faqs";
import { industries as fileIndustries, industryWorkflows as fileIndustryWorkflows } from "@/content/industries";
import { integrations as fileIntegrations } from "@/content/integrations";
import { legalPages as fileLegalPages, pages as filePages } from "@/content/pages";
import { platforms as filePlatforms } from "@/content/platforms";
import { regions as fileRegions } from "@/content/regions";
import {
  categories as fileCategories,
  erpSectors as fileErpSectors,
  homeCards as fileHomeCards,
  platformRecords as filePlatformRecords,
  serviceRecords as fileServiceRecords,
} from "@/content/registry";
import { getServiceSeedDefs } from "@/content/services";
import { site as fileSite } from "@/content/site";
import type { Block, Entry, Faq, Kind } from "@/content/types";
import { isDbContentEnabled, prisma } from "@/server/db/prisma";
import {
  type ApprovalCheckInput,
  isClaimConfirmedByGate,
  isEntryPubliclyLive,
  isPlatformApproved,
  isPreviewHeldActive,
  isServiceInDevelopmentByGate,
  isServiceVisibleByGate,
  pathnameOnly,
  type PlatformApprovalCheckInput,
} from "@/server/governance/publication-gate";
import type {
  CategoryDTO,
  ErpSectorDTO,
  HomeCardDTO,
  IndustryWorkflowDTO,
  NavGroupDTO,
  NavLinkDTO,
  PlatformCatalogDTO,
  PublicEntryDTO,
  ServiceCatalogDTO,
  SitePublicConfig,
} from "./types";

const KIND_FROM_DB: Record<ContentKind, Kind> = {
  PAGE: "page",
  SERVICE: "service",
  PLATFORM: "platform",
  INTEGRATION: "integration",
  INDUSTRY: "industry",
  REGION: "region",
  ARTICLE: "article",
  CASE_STUDY: "case-study",
  LEGAL: "legal",
};

const KIND_TO_DB: Record<Kind, ContentKind> = {
  page: "PAGE",
  service: "SERVICE",
  platform: "PLATFORM",
  integration: "INTEGRATION",
  industry: "INDUSTRY",
  region: "REGION",
  article: "ARTICLE",
  "case-study": "CASE_STUDY",
  legal: "LEGAL",
};

const CLAIM_FROM_DB: Record<ClaimKey, "workingTerms" | "priorWork" | "toolkitLink"> = {
  WORKING_TERMS: "workingTerms",
  PRIOR_WORK: "priorWork",
  TOOLKIT_LINK: "toolkitLink",
};

const CLAIM_TO_DB: Record<"workingTerms" | "priorWork" | "toolkitLink", ClaimKey> = {
  workingTerms: "WORKING_TERMS",
  priorWork: "PRIOR_WORK",
  toolkitLink: "TOOLKIT_LINK",
};

type ConditionalBlock = Block & {
  requiresServiceKey?: string;
  requiresPlatformKey?: string;
  dynamicErpSectors?: boolean;
};

type RawServiceRecord = {
  id: string;
  categoryId: string;
  pageSlug: string;
  anchor: string | null;
  title: string;
  navLabel: string;
  summary: string;
  inDevelopmentFlag: boolean;
  showInNav: boolean;
  showOnHomepage: boolean;
  showInSitemap: boolean;
  regions: string[];
  approval: ApprovalCheckInput | null;
};

type RawPlatformRecord = {
  id: string;
  name: string;
  text: string;
  href: string;
  approval: PlatformApprovalCheckInput | null;
};

type RawErpSectorRecord = {
  id: string;
  name: string;
  care: string;
  modules: {
    id: string;
    title: string;
    description: string;
    approval: ApprovalCheckInput | null;
  }[];
};

type RawContentEntry = {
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
  updatedById: string | null;
  deletedAt: Date | null;
  seo: {
    metaTitle: string;
    metaDescription: string;
    canonicalUrl: string | null;
    allowIndexing: boolean;
    includeInSitemap: boolean;
    ogTitle: string | null;
    ogDescription: string | null;
    ogImageUrl: string | null;
    jsonLdOverride: unknown;
    regionalTarget: "GLOBAL" | "INDIA" | "UAE";
  } | null;
};

type RawFaqRecord = {
  question: string;
  answer: string;
  requiredClaimKey: ClaimKey | null;
};

type RawNavItem = {
  location: NavLocation;
  label: string;
  href: string;
};

type RawSourceData = {
  categories: CategoryDTO[];
  homeCards: HomeCardDTO[];
  services: RawServiceRecord[];
  platforms: RawPlatformRecord[];
  erpSectors: RawErpSectorRecord[];
  claimGates: { key: ClaimKey; isConfirmed: boolean }[];
  entries: RawContentEntry[];
  industries: IndustryWorkflowDTO[];
  homeFaqs: RawFaqRecord[];
  navItems: RawNavItem[];
  siteConfig: SitePublicConfig;
};

export interface ContentProvider {
  readonly source: "file" | "db";
  loadRaw(): Promise<RawSourceData>;
}

export type EvaluatedSnapshot = {
  source: "file" | "db";
  categories: CategoryDTO[];
  homeCards: HomeCardDTO[];
  services: ServiceCatalogDTO[];
  listedServices: ServiceCatalogDTO[];
  liveServiceSlugs: Set<string>;
  visiblePlatforms: PlatformCatalogDTO[];
  visiblePlatformKeys: Set<string>;
  visibleErpSectors: ErpSectorDTO[];
  confirmedClaims: Map<ClaimKey, boolean>;
  liveEntries: PublicEntryDTO[];
  livePaths: Set<string>;
  industries: IndustryWorkflowDTO[];
  homeFaqs: Faq[];
  navByLocation: Map<NavLocation, NavLinkDTO[]>;
  siteConfig: SitePublicConfig;
};

// Optional cross-request cache stored on globalThis (shared across ALL Next.js server chunks!).
// Defaults to 0 ms (always fresh per request, deduplicated via React cache()) unless operator
// explicitly sets CONTENT_CACHE_TTL_MS > 0. Every mutation immediately calls invalidateContentCache().
type GlobalCacheState = {
  version: number;
  at: number;
  snapshot: EvaluatedSnapshot | null;
  source: "file" | "db";
};

const g = globalThis as unknown as { __hyphenContentCache?: GlobalCacheState };

function getConfiguredTtlMs(): number {
  const raw = process.env.CONTENT_CACHE_TTL_MS;
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function invalidateContentCache(): void {
  const prevVersion = g.__hyphenContentCache?.version ?? 0;
  g.__hyphenContentCache = {
    version: prevVersion + 1,
    at: 0,
    snapshot: null,
    source: isDbContentEnabled() ? "db" : "file",
  };
}

function stripBlockPredicates(block: ConditionalBlock): Block {
  const clean = { ...block };
  delete clean.requiresServiceKey;
  delete clean.requiresPlatformKey;
  delete clean.dynamicErpSectors;
  return clean as Block;
}

function mapFileDecision(d: Decision | undefined): ApprovalCheckInput | null {
  if (!d) return null;
  return {
    publish: d.publish === "yes" ? "YES" : d.publish === "no" ? "NO" : "PENDING",
    publicStatus:
      d.status === "delivered" ? "DELIVERED" : d.status === "offered" ? "OFFERED" : d.status === "in-development" ? "IN_DEVELOPMENT" : null,
    delivery:
      d.delivery === "in-house"
        ? "IN_HOUSE"
        : d.delivery === "in-house-or-contractor"
          ? "IN_HOUSE_OR_CONTRACTOR"
          : d.delivery === "partner"
            ? "PARTNER"
            : d.delivery === "planned"
              ? "PLANNED"
              : null,
    evidence: d.evidence,
    wordingApproved: d.wordingApproved,
    finalApproval: d.finalApproval,
  };
}

function mapFilePlatformDecision(d: PlatformDecision | undefined): PlatformApprovalCheckInput | null {
  const base = mapFileDecision(d);
  if (!base || !d) return null;
  return {
    ...base,
    canDeliver: d.canDeliver,
    acceptingProjects: d.acceptingProjects,
    claim:
      d.claim === "delivered-experience"
        ? "DELIVERED_EXPERIENCE"
        : d.claim === "can-implement"
          ? "CAN_IMPLEMENT"
          : d.claim === "not-offered"
            ? "NOT_OFFERED"
            : null,
  };
}

const FILE_NAV_ITEMS: RawNavItem[] = [
  ...([["/platforms", "Platforms"], ["/integrations", "Integrations"], ["/industries", "Industries"], ["/blog", "Blog"], ["/case-studies", "Case studies"], ["/about", "About"]] as [string, string][]).map(([href, label]) => ({ location: "HEADER_PRIMARY" as const, href, label })),
  ...([["/services", "All services"], ["/integrations", "Integrations"], ["/platforms", "Platforms"], ["/industries", "Industries"], ["/about", "About"], ["/uae", "United Arab Emirates"], ["/india", "India"], ["/blog", "Blog"], ["/case-studies", "Case studies"]] as [string, string][]).map(([href, label]) => ({ location: "MOBILE_EXTRA" as const, href, label })),
  ...([["/services", "All services"], ["/services/crm-erp-integration", "CRM and ERP integration"], ["/integrations/hubspot-netsuite", "HubSpot and NetSuite"]] as [string, string][]).map(([href, label]) => ({ location: "FOOTER_SERVICES" as const, href, label })),
  ...([["/about", "About"], ["/platforms", "Platforms"], ["/integrations", "Integrations"], ["/integrations/hubspot", "HubSpot integrations"], ["/industries", "Industries"], ["/blog", "Blog"], ["/case-studies", "Case studies"], ["/contact", "Contact"]] as [string, string][]).map(([href, label]) => ({ location: "FOOTER_COMPANY" as const, href, label })),
  ...([["/uae", "United Arab Emirates"], ["/india", "India"]] as [string, string][]).map(([href, label]) => ({ location: "FOOTER_MARKETS" as const, href, label })),
  ...([["/privacy-policy", "Privacy"], ["/terms", "Terms"], ["/refund-cancellation", "Refunds"], ["/cookie-policy", "Cookies"], ["/disclaimer", "Disclaimer"], ["/accessibility", "Accessibility"]] as [string, string][]).map(([href, label]) => ({ location: "FOOTER_LEGAL" as const, href, label })),
];

function entryToRaw(e: Entry, evidenceLabel: string | null = null): RawContentEntry {
  return {
    kind: KIND_TO_DB[e.kind],
    slug: e.path === "/" ? "home" : e.path.split("/").pop() || "home",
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
    requiredClaimKey: e.requires ? CLAIM_TO_DB[e.requires] : null,
    requiredPlatformKeys: e.platforms ?? [],
    inDevelopmentDefault: Boolean(e.inDevelopment),
    noSitemap: Boolean(e.noSitemap),
    productNamesNote: Boolean(e.productNames),
    updatedById: null,
    deletedAt: null,
    seo: {
      metaTitle: e.seo.title,
      metaDescription: e.seo.description,
      canonicalUrl: null,
      allowIndexing: !e.seo.noindex,
      includeInSitemap: !e.noSitemap && !e.seo.noindex,
      ogTitle: null,
      ogDescription: null,
      ogImageUrl: null,
      jsonLdOverride: null,
      regionalTarget: e.path === "/india" ? "INDIA" : e.path === "/uae" ? "UAE" : "GLOBAL",
    },
  };
}

// ---------------------------------------------------------------------------
// FileContentProvider (fallback when CONTENT_SOURCE=file)
// ---------------------------------------------------------------------------
const fileContentProvider: ContentProvider = {
  source: "file",
  async loadRaw(): Promise<RawSourceData> {
    const serviceEntries: RawContentEntry[] = getServiceSeedDefs().map((def) => ({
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
      workflowStatus: "PUBLISHED",
      contentUpdatedAt: def.updatedAt,
      requiredClaimKey: null,
      requiredPlatformKeys: [],
      inDevelopmentDefault: def.inDevelopmentDefault,
      noSitemap: def.noSitemap,
      productNamesNote: def.productNames,
      updatedById: null,
      deletedAt: null,
      seo: {
        metaTitle: def.seoTitle,
        metaDescription: def.seoDescription,
        canonicalUrl: null,
        allowIndexing: true,
        includeInSitemap: !def.noSitemap,
        ogTitle: null,
        ogDescription: null,
        ogImageUrl: null,
        jsonLdOverride: null,
        regionalTarget: "GLOBAL",
      },
    }));

    const entries: RawContentEntry[] = [
      ...filePages.map((e) => entryToRaw(e)),
      ...serviceEntries,
      ...filePlatforms.map((e) => entryToRaw(e)),
      ...fileIntegrations.map((e) => entryToRaw(e)),
      ...fileIndustries.map((e) => entryToRaw(e)),
      ...fileRegions.map((e) => entryToRaw(e)),
      ...fileArticles.map((e) => entryToRaw(e)),
      ...fileCaseStudies.map((e) => entryToRaw(e, e.evidence)),
      ...fileLegalPages.map((e) => entryToRaw(e)),
    ];

    return {
      categories: fileCategories.map((c) => ({ id: c.id, title: c.title, summary: c.summary })),
      homeCards: fileHomeCards.map((c) => ({ id: c.id, title: c.title, text: c.text, href: c.href, cta: c.cta, services: [...c.services] })),
      services: fileServiceRecords.map((r) => ({
        id: r.id,
        categoryId: r.category,
        pageSlug: r.slug,
        anchor: r.anchor ?? null,
        title: r.title,
        navLabel: r.navLabel,
        summary: r.summary,
        inDevelopmentFlag: Boolean(r.inDevelopment),
        showInNav: r.show.nav,
        showOnHomepage: r.show.homepage,
        showInSitemap: r.show.sitemap,
        regions: [...r.regions],
        approval: mapFileDecision(confirmedApprovals.services[r.id]),
      })),
      platforms: filePlatformRecords.map((p) => ({
        id: p.id,
        name: p.name,
        text: p.text,
        href: p.href,
        approval: mapFilePlatformDecision(confirmedApprovals.platforms[p.id]),
      })),
      erpSectors: fileErpSectors.map((sec) => ({
        id: sec.id,
        name: sec.name,
        care: sec.care,
        modules: sec.modules.map(([id, title, description]) => ({
          id,
          title,
          description,
          approval: mapFileDecision(confirmedApprovals.erpModules[id]),
        })),
      })),
      claimGates: [
        { key: "WORKING_TERMS", isConfirmed: fileConfirmedClaims.workingTerms },
        { key: "PRIOR_WORK", isConfirmed: fileConfirmedClaims.priorWork },
        { key: "TOOLKIT_LINK", isConfirmed: fileConfirmedClaims.toolkitLink },
      ],
      entries,
      industries: fileIndustryWorkflows.map((i) => ({ ...i })),
      homeFaqs: staticHomeFaqs(true).map((f) => ({
        question: f.question,
        answer: f.answer,
        requiredClaimKey: f.question === "How is a project priced?" ? "WORKING_TERMS" : null,
      })),
      navItems: FILE_NAV_ITEMS,
      siteConfig: {
        ...fileSite,
        url: (process.env.NEXT_PUBLIC_SITE_URL || fileSite.url).replace(/\/$/, ""),
        indexable: process.env.SITE_ENV === "production",
        countries: fileCountries,
        consentTextVersion: fileConsentVersion,
      },
    };
  },
};

// ---------------------------------------------------------------------------
// DbContentProvider (PostgreSQL/Prisma when CONTENT_SOURCE=db)
// ---------------------------------------------------------------------------
const dbContentProvider: ContentProvider = {
  source: "db",
  async loadRaw(): Promise<RawSourceData> {
    // Allow-listed selects ONLY — delivery/evidence are evaluated server-side and immediately discarded.
    const [
      categoriesRaw,
      homeCardsRaw,
      serviceItemsRaw,
      platformItemsRaw,
      erpSectorsRaw,
      claimGatesRaw,
      entriesRaw,
      industriesRaw,
      faqsRaw,
      navItemsRaw,
      settingsRaw,
    ] = await Promise.all([
      prisma.serviceCategory.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, title: true, summary: true } }),
      prisma.homeCard.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, title: true, text: true, href: true, cta: true, serviceKeys: true } }),
      prisma.serviceCatalogItem.findMany({
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          categoryId: true,
          pageSlug: true,
          anchor: true,
          title: true,
          navLabel: true,
          summary: true,
          inDevelopmentFlag: true,
          showInNav: true,
          showOnHomepage: true,
          showInSitemap: true,
          regions: true,
          approval: {
            select: {
              publish: true,
              publicStatus: true,
              delivery: true,
              evidence: true,
              wordingApproved: true,
              finalApproval: true,
            },
          },
        },
      }),
      prisma.platformCatalogItem.findMany({
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          text: true,
          href: true,
          approval: {
            select: {
              publish: true,
              publicStatus: true,
              delivery: true,
              evidence: true,
              wordingApproved: true,
              finalApproval: true,
              canDeliver: true,
              acceptingProjects: true,
              claim: true,
            },
          },
        },
      }),
      prisma.erpSector.findMany({
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          care: true,
          modules: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              title: true,
              description: true,
              approval: {
                select: {
                  publish: true,
                  publicStatus: true,
                  delivery: true,
                  evidence: true,
                  wordingApproved: true,
                  finalApproval: true,
                },
              },
            },
          },
        },
      }),
      prisma.claimGate.findMany({ select: { key: true, isConfirmed: true } }),
      prisma.contentEntry.findMany({
        where: { deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { path: "asc" }],
        select: {
          kind: true,
          slug: true,
          path: true,
          title: true,
          combinedTitle: true,
          label: true,
          summary: true,
          eyebrow: true,
          evidenceLabel: true,
          serviceKey: true,
          parentPath: true,
          relatedPaths: true,
          blocksJson: true,
          workflowStatus: true,
          contentUpdatedAt: true,
          requiredClaimKey: true,
          requiredPlatformKeys: true,
          inDevelopmentDefault: true,
          noSitemap: true,
          productNamesNote: true,
          updatedById: true,
          deletedAt: true,
          seoMetadata: {
            select: {
              metaTitle: true,
              metaDescription: true,
              canonicalUrl: true,
              allowIndexing: true,
              includeInSitemap: true,
              ogTitle: true,
              ogDescription: true,
              jsonLdOverride: true,
              regionalTarget: true,
              ogImageAsset: { select: { publicUrl: true } },
            },
          },
        },
      }),
      prisma.industryWorkflow.findMany({ orderBy: { sortOrder: "asc" }, select: { slug: true, name: true, text: true, care: true } }),
      prisma.faqItem.findMany({
        where: { scope: "HOME", workflowStatus: "PUBLISHED" },
        orderBy: { sortOrder: "asc" },
        select: { question: true, answer: true, requiredClaimKey: true },
      }),
      prisma.navigationItem.findMany({
        where: { isVisible: true },
        orderBy: { sortOrder: "asc" },
        select: { location: true, label: true, href: true },
      }),
      prisma.siteSetting.findMany({ where: { isSecret: false }, select: { key: true, valueJson: true } }),
    ]);

    const settingsMap = new Map<string, Prisma.JsonValue>(settingsRaw.map((s) => [s.key, s.valueJson]));
    const str = (k: string, fb: string) => (typeof settingsMap.get(k) === "string" ? (settingsMap.get(k) as string) : fb);
    const strArr = (k: string, fb: string[]) => (Array.isArray(settingsMap.get(k)) ? (settingsMap.get(k) as string[]) : fb);
    const phonesRaw = settingsMap.get("site.phones");
    const phones = Array.isArray(phonesRaw) ? (phonesRaw as { display: string; href: string }[]) : fileSite.phones;

    return {
      categories: categoriesRaw,
      homeCards: homeCardsRaw.map((c) => ({ id: c.id, title: c.title, text: c.text, href: c.href, cta: c.cta, services: c.serviceKeys })),
      services: serviceItemsRaw,
      platforms: platformItemsRaw,
      erpSectors: erpSectorsRaw,
      claimGates: claimGatesRaw,
      entries: entriesRaw.map((e) => ({
        kind: e.kind,
        slug: e.slug,
        path: e.path,
        title: e.title,
        combinedTitle: e.combinedTitle,
        label: e.label,
        summary: e.summary,
        eyebrow: e.eyebrow,
        evidenceLabel: e.evidenceLabel,
        serviceKey: e.serviceKey,
        parentPath: e.parentPath,
        relatedPaths: e.relatedPaths,
        blocksJson: e.blocksJson,
        workflowStatus: e.workflowStatus,
        contentUpdatedAt: e.contentUpdatedAt,
        requiredClaimKey: e.requiredClaimKey,
        requiredPlatformKeys: e.requiredPlatformKeys,
        inDevelopmentDefault: e.inDevelopmentDefault,
        noSitemap: e.noSitemap,
        productNamesNote: e.productNamesNote,
        updatedById: e.updatedById,
        deletedAt: e.deletedAt,
        seo: e.seoMetadata
          ? {
              metaTitle: e.seoMetadata.metaTitle,
              metaDescription: e.seoMetadata.metaDescription,
              canonicalUrl: e.seoMetadata.canonicalUrl,
              allowIndexing: e.seoMetadata.allowIndexing,
              includeInSitemap: e.seoMetadata.includeInSitemap,
              ogTitle: e.seoMetadata.ogTitle,
              ogDescription: e.seoMetadata.ogDescription,
              ogImageUrl: e.seoMetadata.ogImageAsset?.publicUrl ?? null,
              jsonLdOverride: e.seoMetadata.jsonLdOverride,
              regionalTarget: e.seoMetadata.regionalTarget,
            }
          : null,
      })),
      industries: industriesRaw,
      homeFaqs: faqsRaw,
      navItems: navItemsRaw,
      siteConfig: {
        name: str("site.name", fileSite.name),
        tagline: str("site.tagline", fileSite.tagline),
        description: str("site.description", fileSite.description),
        url: (process.env.NEXT_PUBLIC_SITE_URL || fileSite.url).replace(/\/$/, ""),
        indexable: process.env.SITE_ENV === "production",
        email: str("site.email", fileSite.email),
        phones,
        whatsapp: str("site.whatsapp", fileSite.whatsapp),
        locations: strArr("site.locations", fileSite.locations),
        bookingUrl: str("site.bookingUrl", fileSite.bookingUrl),
        toolkitUrl: str("site.toolkitUrl", fileSite.toolkitUrl),
        countries: strArr("enquiry.countries", fileCountries),
        consentTextVersion: str("enquiry.consentTextVersion", fileConsentVersion),
      },
    };
  },
};

function getActiveProvider(): ContentProvider {
  return isDbContentEnabled() ? dbContentProvider : fileContentProvider;
}

// ---------------------------------------------------------------------------
// Single shared evaluator (zero duplication between file and DB providers!)
// ---------------------------------------------------------------------------
function evaluateSnapshot(source: "file" | "db", raw: RawSourceData): EvaluatedSnapshot {
  const preview = isPreviewHeldActive();

  const visibleErpSectors: ErpSectorDTO[] = raw.erpSectors
    .map((sec) => ({
      id: sec.id,
      name: sec.name,
      care: sec.care,
      modules: sec.modules
        .filter((m) => preview || isServiceVisibleByGate(m.id, m.approval))
        .map((m) => ({ id: m.id, title: m.title, description: m.description })),
    }))
    .filter((s) => s.modules.length > 0);

  const visiblePlatforms: PlatformCatalogDTO[] = [];
  const visiblePlatformKeys = new Set<string>();
  for (const p of raw.platforms) {
    if (preview || isPlatformApproved(p.approval)) {
      visiblePlatformKeys.add(p.id);
      visiblePlatforms.push({ id: p.id, name: p.name, text: p.text, href: p.href });
    }
  }

  const visibleServiceKeys = new Set<string>();
  const serviceDtos: ServiceCatalogDTO[] = [];
  for (const s of raw.services) {
    const visible = isServiceVisibleByGate(s.id, s.approval);
    const inDev = isServiceInDevelopmentByGate(s.id, s.approval, s.inDevelopmentFlag);
    if (visible) visibleServiceKeys.add(s.id);
    serviceDtos.push({
      id: s.id,
      category: s.categoryId,
      slug: s.pageSlug,
      anchor: s.anchor ?? undefined,
      title: s.title,
      navLabel: s.navLabel,
      summary: s.summary,
      inDevelopment: inDev,
      show: { nav: s.showInNav, homepage: s.showOnHomepage, sitemap: s.showInSitemap },
      regions: s.regions,
    });
  }

  const liveServiceSlugs = new Set<string>();
  for (const slug of new Set(serviceDtos.map((s) => s.slug))) {
    const primaryOk = serviceDtos.some((s) => s.slug === slug && !s.anchor && visibleServiceKeys.has(s.id));
    if (primaryOk && (slug !== "erp-solutions" || visibleErpSectors.length > 0)) {
      liveServiceSlugs.add(slug);
    }
  }

  const listedServices = serviceDtos.filter((s) => visibleServiceKeys.has(s.id) && liveServiceSlugs.has(s.slug));

  const confirmedClaims = new Map<ClaimKey, boolean>();
  for (const cg of raw.claimGates) {
    confirmedClaims.set(cg.key, cg.isConfirmed);
  }

  const liveIntegrationCount = raw.entries.filter((e) => {
    if (e.kind !== "INTEGRATION") return false;
    return isEntryPubliclyLive({
      kind: e.kind,
      path: e.path,
      slug: e.slug,
      workflowStatus: e.workflowStatus,
      deletedAt: e.deletedAt,
      blocksJson: e.blocksJson,
      requiredClaimKey: e.requiredClaimKey,
      requiredPlatformKeys: e.requiredPlatformKeys,
      visiblePlatformKeys,
      confirmedClaims,
      liveServiceSlugs,
      liveIntegrationCount: 1,
    });
  }).length;

  const liveEntries: PublicEntryDTO[] = [];
  const livePaths = new Set<string>();

  for (const e of raw.entries) {
    const isLive = isEntryPubliclyLive({
      kind: e.kind,
      path: e.path,
      slug: e.slug,
      workflowStatus: e.workflowStatus,
      deletedAt: e.deletedAt,
      blocksJson: e.blocksJson,
      requiredClaimKey: e.requiredClaimKey,
      requiredPlatformKeys: e.requiredPlatformKeys,
      visiblePlatformKeys,
      confirmedClaims,
      liveServiceSlugs,
      liveIntegrationCount,
    });
    if (!isLive) continue;

    const rawBlocks = Array.isArray(e.blocksJson) ? (e.blocksJson as ConditionalBlock[]) : [];
    const resolvedBlocks: Block[] = [];
    for (const blk of rawBlocks) {
      if (blk.requiresServiceKey && !visibleServiceKeys.has(blk.requiresServiceKey)) continue;
      if (blk.requiresPlatformKey && !visiblePlatformKeys.has(blk.requiresPlatformKey)) continue;
      if (blk.dynamicErpSectors) {
        for (const sec of visibleErpSectors) {
          resolvedBlocks.push({
            type: "list",
            id: sec.id,
            heading: sec.name,
            intro: `Screens, fields, roles and reports are configured per client. ${sec.care}`,
            items: sec.modules.map((m) => ({ title: m.title, text: m.description })),
          });
        }
        continue;
      }
      resolvedBlocks.push(stripBlockPredicates(blk));
    }

    // Preserve baseline dynamic combinedTitle/lead.title for parity; respect explicit Admin CMS edits (updatedById !== null)!
    let resolvedTitle = e.title;
    let resolvedLabel = e.label;
    let resolvedInDev = e.inDevelopmentDefault;
    if (e.kind === "SERVICE") {
      const members = serviceDtos.filter((s) => s.slug === e.slug && visibleServiceKeys.has(s.id));
      const allMembers = serviceDtos.filter((s) => s.slug === e.slug);
      const effectiveMembers = members.length ? members : allMembers;
      if (e.updatedById === null) {
        const primaries = effectiveMembers.filter((m) => !m.anchor);
        const lead = primaries[0] ?? effectiveMembers[0];
        if (primaries.length > 1 && e.combinedTitle) {
          resolvedTitle = e.combinedTitle;
          resolvedLabel = e.combinedTitle;
        } else if (lead) {
          resolvedTitle = lead.title;
          resolvedLabel = lead.title;
        }
      }
      resolvedInDev = effectiveMembers.length > 0 && effectiveMembers.every((m) => m.inDevelopment);
    }

    const seo = e.seo;
    const dto: PublicEntryDTO = {
      kind: KIND_FROM_DB[e.kind],
      path: e.path,
      title: resolvedTitle,
      label: resolvedLabel,
      summary: e.summary,
      seo: {
        title: seo?.metaTitle ?? resolvedTitle,
        description: seo?.metaDescription ?? e.summary,
        noindex: seo ? !seo.allowIndexing : false,
      },
      status: e.workflowStatus === "PUBLISHED" ? "published" : "draft",
      requires: e.requiredClaimKey ? CLAIM_FROM_DB[e.requiredClaimKey] : undefined,
      updatedAt: e.contentUpdatedAt,
      eyebrow: e.eyebrow ?? undefined,
      serviceKey: e.serviceKey ?? undefined,
      parent: e.parentPath ?? undefined,
      related: e.relatedPaths,
      blocks: resolvedBlocks,
      platforms: e.requiredPlatformKeys,
      inDevelopment: resolvedInDev,
      noSitemap: e.noSitemap || (seo ? !seo.includeInSitemap : false),
      productNames: e.productNamesNote,
      evidence:
        e.evidenceLabel === "Client project" ||
        e.evidenceLabel === "Prior engineering experience" ||
        e.evidenceLabel === "Demo build"
          ? e.evidenceLabel
          : undefined,
      canonicalOverride: seo?.canonicalUrl ?? null,
      ogTitle: seo?.ogTitle ?? null,
      ogDescription: seo?.ogDescription ?? null,
      ogImageUrl: seo?.ogImageUrl ?? null,
      jsonLdOverride:
        seo?.jsonLdOverride && typeof seo.jsonLdOverride === "object" && !Array.isArray(seo.jsonLdOverride)
          ? (seo.jsonLdOverride as Record<string, unknown>)
          : null,
      regionalTarget: seo?.regionalTarget,
    };

    liveEntries.push(dto);
    livePaths.add(dto.path);
  }

  const homeFaqs: Faq[] = raw.homeFaqs
    .filter((f) => !f.requiredClaimKey || isClaimConfirmedByGate(f.requiredClaimKey, confirmedClaims))
    .map((f) => ({ question: f.question, answer: f.answer }));

  const navByLocation = new Map<NavLocation, NavLinkDTO[]>();
  for (const item of raw.navItems) {
    const arr = navByLocation.get(item.location) ?? [];
    arr.push({ href: item.href, label: item.label });
    navByLocation.set(item.location, arr);
  }

  const listedIds = new Set(listedServices.map((s) => s.id));
  const homeCards = raw.homeCards.filter((c) => c.services.some((id) => listedIds.has(id)));

  return {
    source,
    categories: raw.categories,
    homeCards,
    services: serviceDtos,
    listedServices,
    liveServiceSlugs,
    visiblePlatforms,
    visiblePlatformKeys,
    visibleErpSectors,
    confirmedClaims,
    liveEntries,
    livePaths,
    industries: raw.industries,
    homeFaqs,
    navByLocation,
    siteConfig: raw.siteConfig,
  };
}

const loadSnapshotForRequest = cache(async (): Promise<EvaluatedSnapshot> => {
  const provider = getActiveProvider();
  const ttlMs = getConfiguredTtlMs();
  const state = g.__hyphenContentCache;

  if (
    ttlMs > 0 &&
    state?.snapshot &&
    state.source === provider.source &&
    Date.now() - state.at < ttlMs
  ) {
    return state.snapshot;
  }

  const raw = await provider.loadRaw();
  const evaluated = evaluateSnapshot(provider.source, raw);

  if (ttlMs > 0) {
    g.__hyphenContentCache = {
      version: (state?.version ?? 0) + 1,
      at: Date.now(),
      snapshot: evaluated,
      source: provider.source,
    };
  }

  return evaluated;
});

export async function getPublicSiteConfig(): Promise<SitePublicConfig> {
  return (await loadSnapshotForRequest()).siteConfig;
}

export async function getPublicEntry(path: string): Promise<PublicEntryDTO | undefined> {
  return (await loadSnapshotForRequest()).liveEntries.find((e) => e.path === path);
}

export async function getPublicEntries(kind?: Kind): Promise<PublicEntryDTO[]> {
  const snap = await loadSnapshotForRequest();
  if (!kind) return snap.liveEntries;
  return snap.liveEntries.filter((e) => KIND_TO_DB[e.kind] === KIND_TO_DB[kind]);
}

export async function isPublicPathLive(path: string): Promise<boolean> {
  return (await loadSnapshotForRequest()).livePaths.has(pathnameOnly(path));
}

export async function getPublicCaseStudies(): Promise<PublicEntryDTO[]> {
  return (await loadSnapshotForRequest()).liveEntries.filter((e) => e.kind === "case-study");
}

export async function getPublicCategories(): Promise<CategoryDTO[]> {
  return (await loadSnapshotForRequest()).categories;
}

export async function getPublicHomeCards(): Promise<HomeCardDTO[]> {
  return (await loadSnapshotForRequest()).homeCards;
}

export async function getPublicListedServices(): Promise<ServiceCatalogDTO[]> {
  return (await loadSnapshotForRequest()).listedServices;
}

export async function getPublicVisiblePlatforms(): Promise<PlatformCatalogDTO[]> {
  return (await loadSnapshotForRequest()).visiblePlatforms;
}

export async function getPublicVisiblePlatformKeys(): Promise<Set<string>> {
  return (await loadSnapshotForRequest()).visiblePlatformKeys;
}

export async function getPublicVisibleErpSectors(): Promise<ErpSectorDTO[]> {
  return (await loadSnapshotForRequest()).visibleErpSectors;
}

export async function isPublicClaimConfirmed(key: "workingTerms" | "priorWork" | "toolkitLink"): Promise<boolean> {
  return isClaimConfirmedByGate(CLAIM_TO_DB[key], (await loadSnapshotForRequest()).confirmedClaims);
}

export async function getPublicIndustries(): Promise<IndustryWorkflowDTO[]> {
  return (await loadSnapshotForRequest()).industries;
}

export async function getPublicHomeFaqs(): Promise<Faq[]> {
  return (await loadSnapshotForRequest()).homeFaqs;
}

export async function getPublicNavLinks(location: NavLocation): Promise<NavLinkDTO[]> {
  const snap = await loadSnapshotForRequest();
  return (snap.navByLocation.get(location) ?? []).filter((l) => snap.livePaths.has(pathnameOnly(l.href)));
}

export async function getPublicServiceGroups(): Promise<NavGroupDTO[]> {
  const snap = await loadSnapshotForRequest();
  return snap.categories
    .map((c) => {
      const records = snap.listedServices.filter((r) => r.category === c.id && r.show.nav);
      const links: NavLinkDTO[] = [];
      for (const r of records) {
        const href = `/services/${r.slug}${r.anchor ? `#${r.anchor}` : ""}`;
        if (!links.some((l) => l.href === href)) {
          links.push({ href, label: r.navLabel, sub: Boolean(r.anchor), note: r.inDevelopment ? "In development" : undefined });
        }
      }
      return { title: c.title, links };
    })
    .filter((g) => g.links.length > 0);
}
