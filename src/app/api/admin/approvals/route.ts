import { NextResponse } from "next/server";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";

export async function GET(request: Request) {
  try {
    await requireApiAuth(request, "approvals:read_internal");
    const [services, platforms, erpSectors, claims, history] = await Promise.all([
      prisma.serviceCatalogItem.findMany({ orderBy: [{ categoryId: "asc" }, { sortOrder: "asc" }], include: { approval: true } }),
      prisma.platformCatalogItem.findMany({ orderBy: { sortOrder: "asc" }, include: { approval: true } }),
      prisma.erpSector.findMany({ orderBy: { sortOrder: "asc" }, include: { modules: { orderBy: { sortOrder: "asc" }, include: { approval: true } } } }),
      prisma.claimGate.findMany({ orderBy: { key: "asc" } }),
      prisma.approvalHistory.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    ]);
    return NextResponse.json({ services, platforms, erpSectors, claims, history });
  } catch (err) {
    return authErrorResponse(err);
  }
}
