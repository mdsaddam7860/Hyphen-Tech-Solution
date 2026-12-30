import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { getActiveContentSource, prisma } from "@/server/db/prisma";
import {
  containsUnfinishedLegalPlaceholder,
  explainEntryGate,
  isBusinessApproved,
  isPlatformApproved,
} from "@/server/governance/publication-gate";
import { workflowTransitionSchema } from "@/server/validation/schemas";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, null, { requireCsrf: true });
    const parsed = workflowTransitionSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid workflow transition." }, { status: 400 });

    const { targetStatus } = parsed.data;
    if (targetStatus === "IN_REVIEW" || targetStatus === "DRAFT") {
      if (!hasPermission(session.user.role, "cms:submit_review") && !hasPermission(session.user.role, "cms:publish")) {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
      }
    } else if (!hasPermission(session.user.role, "cms:publish")) {
      return NextResponse.json({ error: "Only Admin or Super Admin can publish or unpublish content." }, { status: 403 });
    }

    const { id } = await context.params;
    const entry = await prisma.contentEntry.findUnique({ where: { id }, include: { seoMetadata: true } });
    if (!entry || entry.deletedAt) return NextResponse.json({ error: "Entry not found." }, { status: 404 });

    if (targetStatus === "PUBLISHED") {
      if (entry.kind === "LEGAL" && containsUnfinishedLegalPlaceholder(entry.blocksJson)) {
        return NextResponse.json({ error: "Legal page still contains [CONFIRM: ...] placeholders and cannot be published." }, { status: 400 });
      }
      if (!entry.seoMetadata?.metaDescription?.trim()) {
        return NextResponse.json({ error: "A meta description is required before publishing." }, { status: 400 });
      }
    }

    const updated = await prisma.contentEntry.update({
      where: { id },
      data: {
        workflowStatus: targetStatus,
        ...(targetStatus === "PUBLISHED" ? { publishedAt: new Date() } : {}),
        updatedById: session.user.id,
      },
    });

    revalidatePublicSite([updated.path]);

    const [svcItems, platItems, claimGates, erpApprovedCount, integrationEntries] = await Promise.all([
      prisma.serviceCatalogItem.findMany({ where: { anchor: null }, select: { pageSlug: true, approval: true } }),
      prisma.platformCatalogItem.findMany({ select: { id: true, approval: true } }),
      prisma.claimGate.findMany({ select: { key: true, isConfirmed: true } }),
      prisma.erpModuleApproval.count({ where: { publish: "YES", wordingApproved: true, finalApproval: true } }),
      prisma.contentEntry.findMany({
        where: { kind: "INTEGRATION", deletedAt: null },
        select: { slug: true, path: true, workflowStatus: true, deletedAt: true, blocksJson: true, requiredClaimKey: true, requiredPlatformKeys: true },
      }),
    ]);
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
      kind: updated.kind,
      path: updated.path,
      slug: updated.slug,
      workflowStatus: updated.workflowStatus,
      deletedAt: updated.deletedAt,
      blocksJson: updated.blocksJson,
      requiredClaimKey: updated.requiredClaimKey,
      requiredPlatformKeys: updated.requiredPlatformKeys,
      visiblePlatformKeys,
      confirmedClaims,
      liveServiceSlugs,
      liveIntegrationCount,
    });
    const contentSource = getActiveContentSource();
    if (contentSource === "file") {
      gate.blockers.push("CONTENT_SOURCE is currently 'file' — set CONTENT_SOURCE=db to display database edits publicly.");
    }

    await writeAuditLog({
      actor: session.user,
      action: targetStatus === "PUBLISHED" ? "cms.publish" : targetStatus === "IN_REVIEW" ? "cms.send_for_review" : "cms.workflow_change",
      entityType: "ContentEntry",
      entityId: id,
      targetLabel: updated.path,
      diff: { from: entry.workflowStatus, to: targetStatus, publiclyLive: gate.isLive, note: parsed.data.changeNote ?? null },
      ip: clientIpFromRequest(request),
    });

    return NextResponse.json({ entry: updated, gate, contentSource });
  } catch (err) {
    return authErrorResponse(err);
  }
}
