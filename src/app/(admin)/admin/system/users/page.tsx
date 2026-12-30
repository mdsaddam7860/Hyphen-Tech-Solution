import { UsersClient } from "@/components/admin/users-client";
import { requirePageAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await requirePageAuth("users:read");
  const [users, invites] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, email: true, name: true, role: true, isActive: true, totpEnabled: true, lastSeenAt: true, deletedAt: true },
    }),
    prisma.userInvite.findMany({
      where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      select: { id: true, email: true, role: true, expiresAt: true },
    }),
  ]);

  return (
    <UsersClient
      currentUserId={session.user.id}
      canManage={hasPermission(session.user.role, "users:manage")}
      initial={users.map((u) => ({
        ...u,
        lastSeenAt: u.lastSeenAt?.toISOString() ?? null,
        deletedAt: u.deletedAt?.toISOString() ?? null,
      }))}
      initialInvites={invites.map((inv) => ({
        ...inv,
        expiresAt: inv.expiresAt.toISOString(),
      }))}
    />
  );
}
