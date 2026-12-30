import { MediaClient } from "@/components/admin/media-client";
import { requirePageAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminMediaPage() {
  const session = await requirePageAuth("media:read");
  const assets = await prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" } });
  return <MediaClient initial={assets} canUpload={hasPermission(session.user.role, "media:write")} canDelete={hasPermission(session.user.role, "media:delete")} />;
}
