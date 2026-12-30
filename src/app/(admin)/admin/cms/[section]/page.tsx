import { notFound } from "next/navigation";
import type { ContentKind } from "@prisma/client";
import { CmsListClient } from "@/components/admin/cms-list-client";
import { requirePageAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

const SECTION_MAP: Record<string, { heading: string; kind: ContentKind }> = {
  pages: { heading: "Pages", kind: "PAGE" },
  services: { heading: "Services", kind: "SERVICE" },
  platforms: { heading: "Platforms", kind: "PLATFORM" },
  integrations: { heading: "Integrations", kind: "INTEGRATION" },
  industries: { heading: "Industries", kind: "INDUSTRY" },
  regions: { heading: "Regions", kind: "REGION" },
  blog: { heading: "Blog", kind: "ARTICLE" },
  "case-studies": { heading: "Case studies", kind: "CASE_STUDY" },
  legal: { heading: "Legal pages", kind: "LEGAL" },
};

export default async function CmsSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const session = await requirePageAuth("cms:read");
  const { section } = await params;
  const cfg = SECTION_MAP[section];
  if (!cfg) notFound();

  const rows = await prisma.contentEntry.findMany({
    where: { deletedAt: null, kind: cfg.kind },
    orderBy: [{ sortOrder: "asc" }, { path: "asc" }],
    select: {
      id: true, kind: true, slug: true, path: true, title: true, workflowStatus: true, contentUpdatedAt: true,
      seoMetadata: { select: { metaDescription: true } },
    },
  });

  return (
    <CmsListClient
      heading={cfg.heading}
      defaultKind={cfg.kind}
      canCreate={hasPermission(session.user.role, "cms:write_draft")}
      entries={rows.map((r) => ({
        id: r.id, kind: r.kind, slug: r.slug, path: r.path, title: r.title,
        workflowStatus: r.workflowStatus, contentUpdatedAt: r.contentUpdatedAt,
        metaDescription: r.seoMetadata?.metaDescription ?? "",
      }))}
    />
  );
}
