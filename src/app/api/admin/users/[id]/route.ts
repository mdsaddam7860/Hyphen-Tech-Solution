import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revokeAllUserSessions } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";
import { updateUserSchema } from "@/server/validation/schemas";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "users:manage", { requireCsrf: true });
    const { id } = await context.params;
    const parsed = updateUserSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid user update." }, { status: 400 });

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });

    // Prevent self-lockout / self-demotion
    if (
      target.id === session.user.id &&
      (parsed.data.isActive === false || (parsed.data.role && parsed.data.role !== "SUPER_ADMIN"))
    ) {
      return NextResponse.json({ error: "You cannot deactivate or demote your own Super Admin account." }, { status: 400 });
    }

    // Prevent removing the last active SUPER_ADMIN
    const losingSuperAdmin =
      target.role === "SUPER_ADMIN" &&
      target.isActive &&
      !target.deletedAt &&
      (parsed.data.isActive === false || (parsed.data.role && parsed.data.role !== "SUPER_ADMIN"));

    if (losingSuperAdmin) {
      const otherActiveSupers = await prisma.user.count({
        where: { role: "SUPER_ADMIN", isActive: true, deletedAt: null, NOT: { id } },
      });
      if (otherActiveSupers === 0) {
        return NextResponse.json({ error: "At least one active Super Admin account must remain." }, { status: 400 });
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
        ...(parsed.data.isActive === true
          ? {
              isActive: true,
              deletedAt: null,
              deletedById: null,
              failedLoginCount: 0,
              lockedUntil: null,
            }
          : {}),
        ...(parsed.data.isActive === false ? { isActive: false } : {}),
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

    // Revoke active sessions immediately on role change or deactivation so new permissions apply right away
    let revokedSessions = 0;
    if ((parsed.data.role !== undefined && parsed.data.role !== target.role) || parsed.data.isActive === false) {
      revokedSessions = await revokeAllUserSessions(id);
    }

    await writeAuditLog({
      actor: session.user,
      action:
        parsed.data.isActive === true && (!target.isActive || target.deletedAt)
          ? "user.reactivated"
          : parsed.data.role !== undefined && parsed.data.role !== target.role
            ? "user.role_changed"
            : "user.update",
      entityType: "User",
      entityId: id,
      targetLabel: updated.email,
      diff: {
        fromRole: target.role,
        toRole: updated.role,
        wasActive: target.isActive,
        isActive: updated.isActive,
        revokedSessions,
      },
      ip: clientIpFromRequest(request),
    });

    return NextResponse.json({
      user: {
        ...updated,
        lastSeenAt: updated.lastSeenAt?.toISOString() ?? null,
        deletedAt: updated.deletedAt?.toISOString() ?? null,
      },
      revokedSessions,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
