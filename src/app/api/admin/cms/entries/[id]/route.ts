import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { updateContentEntrySchema } from "@/server/validation/schemas";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireApiAuth(request, "cms:read");
    const { id } = await context.params;
    const entry = await prisma.contentEntry.findUnique({
      where: { id },
      include: {
        seoMetadata: true,
        revisions: { orderBy: { versionNumber: "desc" }, take: 20, include: { createdBy: { select: { name: true, email: true } } } },
      },
    });
    if (!entry || entry.deletedAt) return NextResponse.json({ error: "Entry not found." }, { status: 404 });
    return NextResponse.json({ entry });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    // Strictly requires cms:write_draft — SEO_MANAGER does NOT have this permission!
    const session = await requireApiAuth(request, "cms:write_draft", { requireCsrf: true });
    const { id } = await context.params;
    const parsed = updateContentEntrySchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload.", details: parsed.error.flatten() }, { status: 400 });
    }

    const existing = await prisma.contentEntry.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) return NextResponse.json({ error: "Entry not found." }, { status: 404 });

    const d = parsed.data;
    const oldPath = existing.path;
    const today = new Date().toISOString().slice(0, 10);

    const updated = await prisma.$transaction(async (tx) => {
      const entry = await tx.contentEntry.update({
        where: { id },
        data: {
          ...(d.slug !== undefined ? { slug: d.slug } : {}),
          ...(d.path !== undefined ? { path: d.path } : {}),
          ...(d.title !== undefined ? { title: d.title } : {}),
          ...(d.combinedTitle !== undefined ? { combinedTitle: d.combinedTitle } : {}),
          ...(d.label !== undefined ? { label: d.label } : {}),
          ...(d.summary !== undefined ? { summary: d.summary } : {}),
          ...(d.eyebrow !== undefined ? { eyebrow: d.eyebrow } : {}),
          ...(d.evidenceLabel !== undefined ? { evidenceLabel: d.evidenceLabel } : {}),
          ...(d.serviceKey !== undefined ? { serviceKey: d.serviceKey } : {}),
          ...(d.parentPath !== undefined ? { parentPath: d.parentPath } : {}),
          ...(d.relatedPaths !== undefined ? { relatedPaths: d.relatedPaths } : {}),
          ...(d.blocksJson !== undefined ? { blocksJson: d.blocksJson as Prisma.InputJsonValue } : {}),
          ...(d.requiredClaimKey !== undefined ? { requiredClaimKey: d.requiredClaimKey } : {}),
          ...(d.requiredPlatformKeys !== undefined ? { requiredPlatformKeys: d.requiredPlatformKeys } : {}),
          ...(d.inDevelopmentDefault !== undefined ? { inDevelopmentDefault: d.inDevelopmentDefault } : {}),
          ...(d.noSitemap !== undefined ? { noSitemap: d.noSitemap } : {}),
          ...(d.productNamesNote !== undefined ? { productNamesNote: d.productNamesNote } : {}),
          ...(d.sortOrder !== undefined ? { sortOrder: d.sortOrder } : {}),
          contentUpdatedAt: today,
          updatedById: session.user.id, // Server-injected ownership marker
        },
      });

      const lastRev = await tx.contentRevision.findFirst({ where: { entryId: id }, orderBy: { versionNumber: "desc" } });
      await tx.contentRevision.create({
        data: {
          entryId: id,
          versionNumber: (lastRev?.versionNumber ?? 0) + 1,
          snapshotJson: { title: entry.title, summary: entry.summary, path: entry.path, blocksJson: entry.blocksJson } as Prisma.InputJsonValue,
          changeNote: d.changeNote || "Content updated",
          createdById: session.user.id,
        },
      });

      // Auto-create 301 redirect if a published entry path changed
      if (existing.workflowStatus === "PUBLISHED" && d.path && d.path !== oldPath) {
        await tx.redirectRule.upsert({
          where: { sourcePath: oldPath },
          create: { sourcePath: oldPath, destinationPath: d.path, statusCode: 301, isActive: true, note: "Auto-created on slug change", createdById: session.user.id },
          update: { destinationPath: d.path, isActive: true },
        });
      }

      return entry;
    });

    revalidatePublicSite([oldPath, updated.path], { redirects: existing.workflowStatus === "PUBLISHED" && Boolean(d.path && d.path !== oldPath) });
    await writeAuditLog({ actor: session.user, action: "cms.update", entityType: "ContentEntry", entityId: id, targetLabel: updated.path, ip: clientIpFromRequest(request) });
    return NextResponse.json({ entry: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "cms:delete", { requireCsrf: true });
    const { id } = await context.params;
    const updated = await prisma.contentEntry.update({
      where: { id },
      data: { deletedAt: new Date(), workflowStatus: "ARCHIVED", updatedById: session.user.id },
    });
    revalidatePublicSite([updated.path]);
    await writeAuditLog({ actor: session.user, action: "cms.archive_delete", entityType: "ContentEntry", entityId: id, targetLabel: updated.path, ip: clientIpFromRequest(request) });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
