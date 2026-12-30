import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";
import { randomToken, sha256Hex } from "@/server/security/crypto";
import { inviteUserSchema } from "@/server/validation/schemas";

export async function GET(request: Request) {
  try {
    await requireApiAuth(request, "users:read");
    const [users, invites] = await Promise.all([
      prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true, email: true, name: true, role: true, isActive: true, totpEnabled: true,
          lastSeenAt: true, deletedAt: true, createdAt: true,
        },
      }),
      prisma.userInvite.findMany({
        where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "desc" },
        select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
      }),
    ]);
    return NextResponse.json({ users, invites });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiAuth(request, "users:manage", { requireCsrf: true });
    const parsed = inviteUserSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid email and role." }, { status: 400 });

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return NextResponse.json({ error: "A user with this email already exists." }, { status: 409 });

    const rawToken = randomToken(32);
    const invite = await prisma.userInvite.create({
      data: {
        email,
        role: parsed.data.role,
        tokenHash: sha256Hex(rawToken),
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        invitedById: session.user.id,
      },
      select: { id: true, email: true, role: true, expiresAt: true },
    });

    await writeAuditLog({ actor: session.user, action: "user.invite_created", entityType: "UserInvite", entityId: invite.id, targetLabel: `${email} (${invite.role})`, ip: clientIpFromRequest(request) });

    // Returned once for owner to share securely (no automatic email claim unless Resend configured)
    return NextResponse.json({
      invite,
      invitePath: `/admin/invite/${rawToken}`,
    }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
