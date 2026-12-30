import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { navItemUpdateSchema } from "@/server/validation/schemas";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "cms:publish", { requireCsrf: true });
    const { id } = await context.params;
    const parsed = navItemUpdateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid navigation update." }, { status: 400 });
    }

    const { applyToAllLocations, ...fields } = parsed.data;
    const existing = await prisma.navigationItem.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Navigation item not found." }, { status: 404 });
    }

    if (applyToAllLocations && fields.isVisible !== undefined) {
      const targetVisibility = fields.isVisible;
      const result = await prisma.navigationItem.updateMany({
        where: { href: existing.href },
        data: { isVisible: targetVisibility, updatedById: session.user.id },
      });
      const updatedItems = await prisma.navigationItem.findMany({
        where: { href: existing.href },
        orderBy: [{ location: "asc" }, { sortOrder: "asc" }],
      });
      revalidatePublicSite([existing.href]);
      await writeAuditLog({
        actor: session.user,
        action: "site.nav_bulk_visibility",
        entityType: "NavigationItem",
        entityId: id,
        targetLabel: existing.href,
        diff: { isVisible: targetVisibility, updatedCount: result.count },
        ip: clientIpFromRequest(request),
      });
      return NextResponse.json({
        item: updatedItems.find((r) => r.id === id) ?? { ...existing, isVisible: targetVisibility },
        updatedItems,
      });
    }

    const item = await prisma.navigationItem.update({
      where: { id },
      data: { ...fields, updatedById: session.user.id },
    });
    revalidatePublicSite([item.href]);
    await writeAuditLog({
      actor: session.user,
      action: "site.nav_update",
      entityType: "NavigationItem",
      entityId: id,
      targetLabel: `${item.location}:${item.href}`,
      diff: fields,
      ip: clientIpFromRequest(request),
    });
    return NextResponse.json({ item });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "cms:publish", { requireCsrf: true });
    const { id } = await context.params;
    const deleted = await prisma.navigationItem.delete({ where: { id } });
    revalidatePublicSite([deleted.href]);
    await writeAuditLog({
      actor: session.user,
      action: "site.nav_delete",
      entityType: "NavigationItem",
      entityId: id,
      targetLabel: `${deleted.location}:${deleted.href}`,
      ip: clientIpFromRequest(request),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
