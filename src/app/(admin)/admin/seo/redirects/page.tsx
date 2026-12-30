import { RedirectsClient } from "@/components/admin/redirects-client";
import { requirePageAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminRedirectsPage() {
  const session = await requirePageAuth("seo:read");
  const redirects = await prisma.redirectRule.findMany({ orderBy: { createdAt: "desc" } });
  return <RedirectsClient initial={redirects} canEdit={hasPermission(session.user.role, "redirects:write")} />;
}
