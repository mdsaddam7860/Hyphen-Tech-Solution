import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "users:manage", { requireCsrf: true });
    const { id } = await context.params;
    const invite = await prisma.userInvite.findUnique({ where: { id } });
    if (!invite || invite.acceptedAt || invite.revokedAt) {
      return NextResponse.json({ error: "Pending invite not found." }, { status: 404 });
    }

    await prisma.userInvite.update({
      where: { id },
      data: { revokedAt: new Date() },
    });

    await writeAuditLog({
      actor: session.user,
      action: "user.invite_revoked",
      entityType: "UserInvite",
      entityId: id,
      targetLabel: `${invite.email} (${invite.role})`,
      ip: clientIpFromRequest(request),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
