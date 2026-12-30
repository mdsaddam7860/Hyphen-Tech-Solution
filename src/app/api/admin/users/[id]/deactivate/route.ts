import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revokeAllUserSessions } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "users:manage", { requireCsrf: true });
    const { id } = await context.params;
    if (id === session.user.id) {
      return NextResponse.json({ error: "Cannot soft-delete your own account." }, { status: 400 });
    }

    // Soft delete preserves immutable AuditLog / ApprovalHistory / ContentEntry.updatedById references.
    const updated = await prisma.user.update({
      where: { id },
      data: { isActive: false, deletedAt: new Date(), deletedById: session.user.id },
      select: { id: true, email: true, isActive: true, deletedAt: true },
    });
    const revoked = await revokeAllUserSessions(id);

    await writeAuditLog({ actor: session.user, action: "user.soft_deleted", entityType: "User", entityId: id, targetLabel: updated.email, diff: { revokedSessions: revoked }, ip: clientIpFromRequest(request) });
    return NextResponse.json({ ok: true, user: updated, revokedSessions: revoked });
  } catch (err) {
    return authErrorResponse(err);
  }
}
