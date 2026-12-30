import { ApprovalsClient } from "@/components/admin/approvals-client";
import { requirePageAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminApprovalsPage() {
  await requirePageAuth("approvals:read_internal");
  const [services, platforms, erpSectors, claims, history] = await Promise.all([
    prisma.serviceCatalogItem.findMany({ orderBy: [{ categoryId: "asc" }, { sortOrder: "asc" }], include: { approval: true } }),
    prisma.platformCatalogItem.findMany({ orderBy: { sortOrder: "asc" }, include: { approval: true } }),
    prisma.erpSector.findMany({ orderBy: { sortOrder: "asc" }, include: { modules: { orderBy: { sortOrder: "asc" }, include: { approval: true } } } }),
    prisma.claimGate.findMany({ orderBy: { key: "asc" } }),
    prisma.approvalHistory.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
  ]);

  return (
    <ApprovalsClient
      services={services}
      platforms={platforms}
      erpSectors={erpSectors}
      claims={claims}
      history={history.map((h) => ({ id: h.id, targetType: h.targetType, targetKey: h.targetKey, reason: h.reason, actorNameSnapshot: h.actorNameSnapshot, createdAt: h.createdAt.toISOString() }))}
    />
  );
}
