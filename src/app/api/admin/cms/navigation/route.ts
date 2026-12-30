import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { navItemSchema } from "@/server/validation/schemas";

export async function GET(request: Request) {
  try {
    await requireApiAuth(request, "cms:read");
    const items = await prisma.navigationItem.findMany({ orderBy: [{ location: "asc" }, { sortOrder: "asc" }] });
    return NextResponse.json({ items });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiAuth(request, "cms:publish", { requireCsrf: true });
    const parsed = navItemSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid navigation item." }, { status: 400 });
    const item = await prisma.navigationItem.create({
      data: { ...parsed.data, updatedById: session.user.id },
    });
    revalidatePublicSite();
    await writeAuditLog({ actor: session.user, action: "site.nav_create", entityType: "NavigationItem", entityId: item.id, targetLabel: `${item.location}:${item.href}`, ip: clientIpFromRequest(request) });
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
