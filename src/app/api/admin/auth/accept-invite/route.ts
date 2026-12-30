import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { isSameOriginOrReject } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";
import { sha256Hex } from "@/server/security/crypto";
import { hashPassword, validatePasswordStrength } from "@/server/security/password";
import { acceptInviteSchema } from "@/server/validation/schemas";

export async function POST(request: Request) {
  if (!isSameOriginOrReject(request)) {
    return NextResponse.json({ error: "Unauthorized origin." }, { status: 403 });
  }
  const parsed = acceptInviteSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid invite submission." }, { status: 400 });
  }
  const pwCheck = validatePasswordStrength(parsed.data.password);
  if (!pwCheck.ok) return NextResponse.json({ error: pwCheck.reason }, { status: 400 });

  const tokenHash = sha256Hex(parsed.data.token);
  const invite = await prisma.userInvite.findUnique({ where: { tokenHash } });
  if (!invite || invite.acceptedAt || invite.revokedAt || invite.expiresAt.getTime() <= Date.now()) {
    return NextResponse.json({ error: "Invite link is invalid or expired." }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { email: invite.email } });
  if (existing) {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: invite.email,
        name: parsed.data.name,
        passwordHash,
        role: invite.role,
        isActive: true,
        invitedById: invite.invitedById,
      },
      select: { id: true, email: true, name: true, role: true },
    });
    await tx.userInvite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } });
    return created;
  });

  await writeAuditLog({ actor: user, action: "auth.invite_accepted", entityType: "User", entityId: user.id, targetLabel: user.email, ip: clientIpFromRequest(request) });
  return NextResponse.json({ ok: true, user });
}
