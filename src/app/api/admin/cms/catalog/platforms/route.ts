import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { platformCatalogCreateSchema } from "@/server/validation/schemas";

export async function GET(request: Request) {
  try {
    await requireApiAuth(request, "catalog:read");
    const items = await prisma.platformCatalogItem.findMany({ orderBy: { sortOrder: "asc" } });
    return NextResponse.json({ items });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiAuth(request, "catalog:write", { requireCsrf: true });
    const parsed = platformCatalogCreateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid payload.", details: parsed.error.flatten() }, { status: 400 });
    const item = await prisma.platformCatalogItem.create({
      data: {
        ...parsed.data,
        updatedById: session.user.id, // Server-injected; client updatedById stripped by Zod
      } as never,
    });
    revalidatePublicSite();
    await writeAuditLog({ actor: session.user, action: "catalog.platforms_create", entityType: "platformCatalogItem", entityId: item.id, targetLabel: String((item as Record<string, unknown>).name ?? item.id), ip: clientIpFromRequest(request) });
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
