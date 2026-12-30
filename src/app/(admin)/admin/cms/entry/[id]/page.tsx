import { notFound } from "next/navigation";
import { EntryEditorClient } from "@/components/admin/entry-editor-client";
import { requirePageAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { getActiveContentSource, prisma } from "@/server/db/prisma";
import { explainEntryGate, isBusinessApproved, isPlatformApproved } from "@/server/governance/publication-gate";

export const dynamic = "force-dynamic";

export default async function AdminEntryEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePageAuth("cms:read");
  const { id } = await params;
  const [entry, svcItems, platItems, claimGates, erpApprovedCount, integrationEntries] = await Promise.all([
    prisma.contentEntry.findUnique({
      where: { id },
      include: {
        seoMetadata: true,
        revisions: { orderBy: { versionNumber: "desc" }, take: 20, include: { createdBy: { select: { name: true } } } },
      },
    }),
    prisma.serviceCatalogItem.findMany({ where: { anchor: null }, select: { pageSlug: true, approval: true } }),
    prisma.platformCatalogItem.findMany({ select: { id: true, approval: true } }),
    prisma.claimGate.findMany({ select: { key: true, isConfirmed: true } }),
    prisma.erpModuleApproval.count({ where: { publish: "YES", wordingApproved: true, finalApproval: true } }),
    prisma.contentEntry.findMany({
      where: { kind: "INTEGRATION", deletedAt: null },
      select: { slug: true, path: true, workflowStatus: true, deletedAt: true, blocksJson: true, requiredClaimKey: true, requiredPlatformKeys: true },
    }),
  ]);
  if (!entry || entry.deletedAt) notFound();

  const liveServiceSlugs = new Set<string>();
  for (const s of svcItems) {
    if (isBusinessApproved(s.approval) && (s.pageSlug !== "erp-solutions" || erpApprovedCount > 0)) {
      liveServiceSlugs.add(s.pageSlug);
    }
  }
  const visiblePlatformKeys = new Set(platItems.filter((p) => isPlatformApproved(p.approval)).map((p) => p.id));
  const confirmedClaims = new Map(claimGates.map((c) => [c.key, c.isConfirmed]));
  const liveIntegrationCount = integrationEntries.filter((ie) =>
    explainEntryGate({
      kind: "INTEGRATION",
      path: ie.path,
      slug: ie.slug,
      workflowStatus: ie.workflowStatus,
      deletedAt: ie.deletedAt,
      blocksJson: ie.blocksJson,
      requiredClaimKey: ie.requiredClaimKey,
      requiredPlatformKeys: ie.requiredPlatformKeys,
      visiblePlatformKeys,
      confirmedClaims,
      liveServiceSlugs,
      liveIntegrationCount: 1,
    }).isLive,
  ).length;

  const gate = explainEntryGate({
    kind: entry.kind,
    path: entry.path,
    slug: entry.slug,
    workflowStatus: entry.workflowStatus,
    deletedAt: entry.deletedAt,
    blocksJson: entry.blocksJson,
    requiredClaimKey: entry.requiredClaimKey,
    requiredPlatformKeys: entry.requiredPlatformKeys,
    visiblePlatformKeys,
    confirmedClaims,
    liveServiceSlugs,
    liveIntegrationCount,
  });
  const contentSource = getActiveContentSource();
  if (contentSource === "file") {
    gate.blockers.push("CONTENT_SOURCE is currently 'file' — set CONTENT_SOURCE=db in .env.local to display DB changes publicly.");
  }

  const canEditSeo =
    hasPermission(session.user.role, "seo:write") ||
    (hasPermission(session.user.role, "seo:write_own_draft") &&
      entry.workflowStatus === "DRAFT" &&
      entry.createdById === session.user.id);

  return (
    <EntryEditorClient
      canEditBody={hasPermission(session.user.role, "cms:write_draft")}
      canEditSeo={canEditSeo}
      canSubmitReview={hasPermission(session.user.role, "cms:submit_review")}
      canPublish={hasPermission(session.user.role, "cms:publish")}
      contentSource={contentSource}
      initialGate={gate}
      initial={{
        id: entry.id,
        kind: entry.kind,
        slug: entry.slug,
        path: entry.path,
        title: entry.title,
        label: entry.label,
        summary: entry.summary,
        workflowStatus: entry.workflowStatus,
        relatedPaths: entry.relatedPaths,
        blocksJson: Array.isArray(entry.blocksJson) ? (entry.blocksJson as never[]) : [],
        seoMetadata: entry.seoMetadata
          ? {
              metaTitle: entry.seoMetadata.metaTitle,
              metaDescription: entry.seoMetadata.metaDescription,
              focusKeyword: entry.seoMetadata.focusKeyword,
              secondaryKeywords: entry.seoMetadata.secondaryKeywords,
              canonicalUrl: entry.seoMetadata.canonicalUrl,
              allowIndexing: entry.seoMetadata.allowIndexing,
              includeInSitemap: entry.seoMetadata.includeInSitemap,
              ogTitle: entry.seoMetadata.ogTitle,
              ogDescription: entry.seoMetadata.ogDescription,
              schemaType: entry.seoMetadata.schemaType,
              regionalTarget: entry.seoMetadata.regionalTarget,
              regionalKeywords: entry.seoMetadata.regionalKeywords,
            }
          : null,
        revisions: entry.revisions.map((r) => ({ id: r.id, versionNumber: r.versionNumber, changeNote: r.changeNote, createdAt: r.createdAt.toISOString(), createdBy: r.createdBy })),
      }}
    />
  );
}
