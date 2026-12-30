import { SeoOverviewClient } from "@/components/admin/seo-client";
import { requirePageAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminSeoPage() {
  const session = await requirePageAuth("seo:read");
  const entries = await prisma.contentEntry.findMany({
    where: { deletedAt: null },
    orderBy: [{ path: "asc" }],
    select: { id: true, path: true, title: true, workflowStatus: true, seoMetadata: true },
  });
  return (
    <SeoOverviewClient
      canEdit={hasPermission(session.user.role, "seo:write")}
      initial={entries.map((e) => ({
        entryId: e.id,
        path: e.path,
        title: e.title,
        workflowStatus: e.workflowStatus,
        metaTitle: e.seoMetadata?.metaTitle ?? e.title,
        metaDescription: e.seoMetadata?.metaDescription ?? "",
        allowIndexing: e.seoMetadata?.allowIndexing ?? true,
        includeInSitemap: e.seoMetadata?.includeInSitemap ?? true,
        focusKeyword: e.seoMetadata?.focusKeyword ?? null,
        secondaryKeywords: e.seoMetadata?.secondaryKeywords ?? [],
        canonicalUrl: e.seoMetadata?.canonicalUrl ?? null,
        ogTitle: e.seoMetadata?.ogTitle ?? null,
        ogDescription: e.seoMetadata?.ogDescription ?? null,
        regionalTarget: e.seoMetadata?.regionalTarget ?? "GLOBAL",
        regionalKeywords: e.seoMetadata?.regionalKeywords ?? [],
      }))}
    />
  );
}
