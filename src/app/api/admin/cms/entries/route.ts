import { NextResponse } from "next/server";
import type { ContentKind, Prisma } from "@prisma/client";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { createContentEntrySchema } from "@/server/validation/schemas";

export async function GET(request: Request) {
  try {
    await requireApiAuth(request, "cms:read");
    const url = new URL(request.url);
    const kind = url.searchParams.get("kind") as ContentKind | null;
    const entries = await prisma.contentEntry.findMany({
      where: { deletedAt: null, ...(kind ? { kind } : {}) },
      orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { path: "asc" }],
      select: {
        id: true,
        kind: true,
        slug: true,
        path: true,
        title: true,
        label: true,
        summary: true,
        workflowStatus: true,
        contentUpdatedAt: true,
        updatedById: true,
        updatedAt: true,
        inDevelopmentDefault: true,
        seoMetadata: { select: { metaTitle: true, metaDescription: true, allowIndexing: true, includeInSitemap: true, focusKeyword: true } },
      },
    });
    return NextResponse.json({ entries });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiAuth(request, "cms:write_draft", { requireCsrf: true });
    const parsed = createContentEntrySchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid content entry.", details: parsed.error.flatten() }, { status: 400 });
    }
    const d = parsed.data;
    const today = new Date().toISOString().slice(0, 10);

    const created = await prisma.$transaction(async (tx) => {
      const entry = await tx.contentEntry.create({
        data: {
          kind: d.kind,
          slug: d.slug,
          path: d.path,
          title: d.title,
          combinedTitle: d.combinedTitle ?? null,
          label: d.label,
          summary: d.summary,
          eyebrow: d.eyebrow ?? null,
          evidenceLabel: d.evidenceLabel ?? null,
          serviceKey: d.serviceKey ?? null,
          parentPath: d.parentPath ?? null,
          relatedPaths: d.relatedPaths ?? [],
          blocksJson: d.blocksJson as Prisma.InputJsonValue,
          workflowStatus: "DRAFT", // Always created as DRAFT
          contentUpdatedAt: today,
          requiredClaimKey: d.requiredClaimKey ?? null,
          requiredPlatformKeys: d.requiredPlatformKeys ?? [],
          inDevelopmentDefault: d.inDevelopmentDefault ?? false,
          noSitemap: d.noSitemap ?? false,
          productNamesNote: d.productNamesNote ?? false,
          sortOrder: d.sortOrder ?? 0,
          createdById: session.user.id,
          updatedById: session.user.id, // Server-injected ownership marker
        },
      });
      await tx.seoMetadata.create({
        data: {
          entryId: entry.id,
          metaTitle: d.title,
          metaDescription: "",
          schemaType: d.kind === "SERVICE" || d.kind === "INTEGRATION" || d.kind === "PLATFORM" ? "SERVICE" : d.kind === "ARTICLE" ? "BLOG_POSTING" : d.kind === "CASE_STUDY" ? "ARTICLE" : "WEB_PAGE",
          updatedById: session.user.id,
        },
      });
      await tx.contentRevision.create({
        data: {
          entryId: entry.id,
          versionNumber: 1,
          snapshotJson: { title: entry.title, summary: entry.summary, blocksJson: entry.blocksJson } as Prisma.InputJsonValue,
          changeNote: d.changeNote || "Initial draft created",
          createdById: session.user.id,
        },
      });
      return entry;
    });

    revalidatePublicSite([created.path]);
    await writeAuditLog({ actor: session.user, action: "cms.create", entityType: "ContentEntry", entityId: created.id, targetLabel: created.path, ip: clientIpFromRequest(request) });
    return NextResponse.json({ entry: created }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
