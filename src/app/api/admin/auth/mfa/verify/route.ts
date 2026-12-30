import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { rotateSession, setSessionCookies } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";
import { decryptSecret } from "@/server/security/crypto";
import { verifyTotpCode } from "@/server/security/totp";

const verifySchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit code.") }).strip();

export async function POST(request: Request) {
  try {
    const session = await requireApiAuth(request, null, { allowMfaSetupScope: true, requireCsrf: true });
    const parsed = verifySchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid 6-digit code." }, { status: 400 });

    const user = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!user?.totpSecretEnc) return NextResponse.json({ error: "Start MFA setup first." }, { status: 400 });

    const secret = decryptSecret(user.totpSecretEnc);
    if (!verifyTotpCode(secret, parsed.data.code)) {
      return NextResponse.json({ error: "Code did not match. Check your device clock and try again." }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { totpEnabled: true, totpVerifiedAt: new Date() },
    });

    // Rotate session and upgrade scope from MFA_SETUP_ONLY -> FULL
    const ip = clientIpFromRequest(request);
    const rotated = await rotateSession(session.sessionId, {
      userId: user.id,
      scope: "FULL",
      ip,
      userAgent: request.headers.get("user-agent"),
    });
    await setSessionCookies(rotated.rawToken, rotated.csrfSecret, rotated.expiresAt);

    await writeAuditLog({ actor: user, action: "auth.mfa_enabled", entityType: "User", entityId: user.id, targetLabel: user.email, ip });
    return NextResponse.json({ ok: true, scope: "FULL" });
  } catch (err) {
    return authErrorResponse(err);
  }
}
