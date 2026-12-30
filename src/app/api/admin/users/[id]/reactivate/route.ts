import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";
import { reactivateUserSchema } from "@/server/validation/schemas";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "users:manage", { requireCsrf: true });
    const { id } = await context.params;
    const raw = await request.json().catch(() => ({}));
    const parsed = reactivateUserSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reactivate request." }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        isActive: true,
        deletedAt: null,
        deletedById: null,
        failedLoginCount: 0,
        lockedUntil: null,
        ...(parsed.data.role ? { role: parsed.data.role } : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        totpEnabled: true,
        lastSeenAt: true,
        deletedAt: true,
      },
    });

    await writeAuditLog({
      actor: session.user,
      action: "user.reactivated",
      entityType: "User",
      entityId: id,
      targetLabel: updated.email,
      diff: { fromRole: existing.role, toRole: updated.role },
      ip: clientIpFromRequest(request),
    });

    return NextResponse.json({
      ok: true,
      user: {
        ...updated,
        lastSeenAt: updated.lastSeenAt?.toISOString() ?? null,
        deletedAt: updated.deletedAt?.toISOString() ?? null,
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
