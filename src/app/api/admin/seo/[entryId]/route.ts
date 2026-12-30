import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { seoUpdateSchema } from "@/server/validation/schemas";

export async function GET(request: Request, context: { params: Promise<{ entryId: string }> }) {
  try {
    await requireApiAuth(request, "seo:read");
    const { entryId } = await context.params;
    const seo = await prisma.seoMetadata.findUnique({
      where: { entryId },
      include: { entry: { select: { id: true, path: true, title: true, kind: true, workflowStatus: true } }, ogImageAsset: { select: { id: true, publicUrl: true, filename: true } } },
    });
    if (!seo) return NextResponse.json({ error: "SEO record not found." }, { status: 404 });
    return NextResponse.json({ seo });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ entryId: string }> }) {
  try {
    const session = await requireApiAuth(request, null, { requireCsrf: true });
    const { entryId } = await context.params;
    const entry = await prisma.contentEntry.findUnique({ where: { id: entryId } });
    if (!entry || entry.deletedAt) return NextResponse.json({ error: "Entry not found." }, { status: 404 });

    // Fine-grained RBAC: SUPER_ADMIN/ADMIN/SEO_MANAGER can edit all SEO metadata;
    // EDITOR can edit SEO metadata ONLY on their own DRAFT entries (matching PDF page 14).
    const canEditAll = hasPermission(session.user.role, "seo:write");
    const canEditOwnDraft =
      hasPermission(session.user.role, "seo:write_own_draft") &&
      entry.workflowStatus === "DRAFT" &&
      entry.createdById === session.user.id;

    if (!canEditAll && !canEditOwnDraft) {
      return NextResponse.json({ error: "You do not have permission to edit SEO metadata for this page." }, { status: 403 });
    }

    const parsed = seoUpdateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid SEO metadata.", details: parsed.error.flatten() }, { status: 400 });
    }
    const d = parsed.data;

    // Validate canonical override (must be empty/null, relative /, or https URL)
    if (d.canonicalUrl && !d.canonicalUrl.startsWith("/") && !d.canonicalUrl.startsWith("https://")) {
      return NextResponse.json({ error: "Canonical URL must be relative ('/...') or start with https://." }, { status: 400 });
    }

    const updated = await prisma.seoMetadata.upsert({
      where: { entryId },
      create: {
        entryId,
        metaTitle: d.metaTitle,
        metaDescription: d.metaDescription,
        focusKeyword: d.focusKeyword ?? null,
        secondaryKeywords: d.secondaryKeywords ?? [],
        canonicalUrl: d.canonicalUrl || null,
        allowIndexing: d.allowIndexing ?? true,
        includeInSitemap: d.includeInSitemap ?? true,
        ogTitle: d.ogTitle ?? null,
        ogDescription: d.ogDescription ?? null,
        ogImageAssetId: d.ogImageAssetId ?? null,
        schemaType: d.schemaType ?? "WEB_PAGE",
        jsonLdOverride: d.jsonLdOverride === undefined || d.jsonLdOverride === null ? undefined : (d.jsonLdOverride as Prisma.InputJsonValue),
        regionalTarget: d.regionalTarget ?? "GLOBAL",
        regionalKeywords: d.regionalKeywords ?? [],
        updatedById: session.user.id, // Server-injected ownership marker
      },
      update: {
        metaTitle: d.metaTitle,
        metaDescription: d.metaDescription,
        ...(d.focusKeyword !== undefined ? { focusKeyword: d.focusKeyword } : {}),
        ...(d.secondaryKeywords !== undefined ? { secondaryKeywords: d.secondaryKeywords } : {}),
        ...(d.canonicalUrl !== undefined ? { canonicalUrl: d.canonicalUrl || null } : {}),
        ...(d.allowIndexing !== undefined ? { allowIndexing: d.allowIndexing } : {}),
        ...(d.includeInSitemap !== undefined ? { includeInSitemap: d.includeInSitemap } : {}),
        ...(d.ogTitle !== undefined ? { ogTitle: d.ogTitle } : {}),
        ...(d.ogDescription !== undefined ? { ogDescription: d.ogDescription } : {}),
        ...(d.ogImageAssetId !== undefined ? { ogImageAssetId: d.ogImageAssetId } : {}),
        ...(d.schemaType !== undefined ? { schemaType: d.schemaType } : {}),
        ...(d.jsonLdOverride !== undefined ? { jsonLdOverride: d.jsonLdOverride === null ? Prisma.DbNull : (d.jsonLdOverride as Prisma.InputJsonValue) } : {}),
        ...(d.regionalTarget !== undefined ? { regionalTarget: d.regionalTarget } : {}),
        ...(d.regionalKeywords !== undefined ? { regionalKeywords: d.regionalKeywords } : {}),
        updatedById: session.user.id, // Server-injected ownership marker
      },
    });

    revalidatePublicSite([entry.path]);
    await writeAuditLog({ actor: session.user, action: "seo.update", entityType: "SeoMetadata", entityId: updated.id, targetLabel: entry.path, diff: { metaTitle: d.metaTitle, allowIndexing: d.allowIndexing }, ip: clientIpFromRequest(request) });
    return NextResponse.json({ seo: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
