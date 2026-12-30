import { NavigationClient } from "@/components/admin/navigation-client";
import { requirePageAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { getActiveContentSource, prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminNavigationPage() {
  const session = await requirePageAuth("cms:read");
  const items = await prisma.navigationItem.findMany({ orderBy: [{ location: "asc" }, { sortOrder: "asc" }] });
  return (
    <NavigationClient
      initial={items}
      canEdit={hasPermission(session.user.role, "cms:publish")}
      contentSource={getActiveContentSource()}
    />
  );
}
