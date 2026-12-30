import { DashboardClient } from "@/components/admin/dashboard-client";
import { requirePageAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await requirePageAuth("dashboard:read");
  const canSeeLeads = hasPermission(session.user.role, "leads:read");
  const canRetryLeads = hasPermission(session.user.role, "leads:retry");
  const canSeeAudit = hasPermission(session.user.role, "audit:read");

  const [
    publishedPages, draftPages, inReviewPages, blogPublished, blogDraft,
    missingMetaCount, missingAltCount, pendingApprovals,
    newLeadsCount, failedHubspotCount, failedEmailCount,
    recentLeads, recentActivity,
  ] = await Promise.all([
    prisma.contentEntry.count({ where: { deletedAt: null, workflowStatus: "PUBLISHED" } }),
    prisma.contentEntry.count({ where: { deletedAt: null, workflowStatus: "DRAFT" } }),
    prisma.contentEntry.count({ where: { deletedAt: null, workflowStatus: "IN_REVIEW" } }),
    prisma.contentEntry.count({ where: { deletedAt: null, kind: "ARTICLE", workflowStatus: "PUBLISHED" } }),
    prisma.contentEntry.count({ where: { deletedAt: null, kind: "ARTICLE", workflowStatus: "DRAFT" } }),
    prisma.seoMetadata.count({ where: { metaDescription: "" } }),
    prisma.mediaAsset.count({ where: { isDecorative: false, OR: [{ altText: null }, { altText: "" }] } }),
    prisma.serviceApproval.count({ where: { publish: "PENDING" } }),
    canSeeLeads ? prisma.lead.count({ where: { status: "NEW" } }) : Promise.resolve(0),
    canSeeLeads ? prisma.lead.count({ where: { hubspotSyncStatus: { in: ["FAILED", "DEAD_LETTER"] } } }) : Promise.resolve(0),
    canSeeLeads ? prisma.lead.count({ where: { emailSyncStatus: { in: ["FAILED", "DEAD_LETTER"] } } }) : Promise.resolve(0),
    canSeeLeads
      ? prisma.lead.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, referenceCode: true, name: true, country: true, service: true, status: true, hubspotSyncStatus: true, emailSyncStatus: true, createdAt: true } })
      : Promise.resolve([]),
    canSeeAudit
      ? prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, select: { id: true, action: true, entityType: true, targetLabel: true, actorNameSnapshot: true, actorRole: true, createdAt: true } })
      : Promise.resolve([]),
  ]);

  return (
    <DashboardClient
      canRetryLeads={canRetryLeads}
      initial={{
        kpis: { publishedPages, draftPages, inReviewPages, blogPublished, blogDraft, newLeadsCount, pendingApprovals },
        attention: { missingMetaCount, missingAltCount, failedHubspotCount, failedEmailCount },
        recentLeads: recentLeads.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
        recentActivity: recentActivity.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
      }}
    />
  );
}
