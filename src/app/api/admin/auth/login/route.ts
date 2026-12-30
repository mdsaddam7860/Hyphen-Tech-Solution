import { NextResponse } from "next/server";
import { checkLoginRateLimit, recordFailedLoginAttempt } from "@/lib/leads/rate-limit";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { isSameOriginOrReject } from "@/server/auth/authorize";
import { requiresMandatoryMfa } from "@/server/auth/permissions";
import { createSession, setSessionCookies } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";
import { decryptSecret } from "@/server/security/crypto";
import { verifyPassword } from "@/server/security/password";
import { consumeBackupCode, verifyTotpCode } from "@/server/security/totp";
import { loginSchema } from "@/server/validation/schemas";

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export async function POST(request: Request) {
  if (!isSameOriginOrReject(request)) {
    return NextResponse.json({ error: "Unauthorized origin." }, { status: 403 });
  }
  const ip = clientIpFromRequest(request);
  const rate = await checkLoginRateLimit(ip);
  if (!rate.allowed) {
    const waitMinutes = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60));
    return NextResponse.json(
      { error: `Too many failed sign-in attempts. Try again in about ${waitMinutes} minute${waitMinutes === 1 ? "" : "s"}.` },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.isActive || user.deletedAt) {
    await recordFailedLoginAttempt(ip);
    await writeAuditLog({ action: "auth.login_failed", entityType: "User", targetLabel: email, diff: { reason: "invalid_or_inactive" }, ip });
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    return NextResponse.json({ error: "Account temporarily locked. Try again later." }, { status: 423 });
  }

  const passwordOk = await verifyPassword(user.passwordHash, parsed.data.password);
  if (!passwordOk) {
    const nextFailed = user.failedLoginCount + 1;
    await Promise.all([
      recordFailedLoginAttempt(ip),
      prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: nextFailed,
          lockedUntil: nextFailed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
        },
      }),
    ]);
    await writeAuditLog({ actor: user, action: "auth.login_failed", entityType: "User", entityId: user.id, targetLabel: user.email, diff: { reason: "bad_password", failedCount: nextFailed }, ip });
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  // If TOTP is enabled, verify TOTP code or single-use backup code
  // Note: step 1 (missing totpCode) is NOT recorded as a failed attempt.
  if (user.totpEnabled && user.totpSecretEnc) {
    if (!parsed.data.totpCode) {
      return NextResponse.json({ mfaRequired: true, message: "Enter the 6-digit authenticator code or a backup code." }, { status: 200 });
    }
    let mfaOk = false;
    try {
      const secret = decryptSecret(user.totpSecretEnc);
      mfaOk = verifyTotpCode(secret, parsed.data.totpCode);
    } catch {
      mfaOk = false;
    }
    if (!mfaOk && user.totpBackupCodesHash.length > 0) {
      const backup = consumeBackupCode(parsed.data.totpCode, user.totpBackupCodesHash);
      if (backup.matched) {
        mfaOk = true;
        await prisma.user.update({ where: { id: user.id }, data: { totpBackupCodesHash: backup.remainingHashes } });
      }
    }
    if (!mfaOk) {
      await recordFailedLoginAttempt(ip);
      await writeAuditLog({ actor: user, action: "auth.mfa_failed", entityType: "User", entityId: user.id, targetLabel: user.email, ip });
      return NextResponse.json({ error: "Invalid authenticator or backup code.", mfaRequired: true }, { status: 401 });
    }
  }

  // Reset lockout counters and update lastSeenAt
  await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastSeenAt: new Date() },
  });

  // Enforce mandatory MFA setup scope for SUPER_ADMIN and ADMIN until TOTP is enrolled
  const scope = requiresMandatoryMfa(user.role) && !user.totpEnabled ? "MFA_SETUP_ONLY" : "FULL";
  const { rawToken, csrfSecret, expiresAt } = await createSession({
    userId: user.id,
    scope,
    ip,
    userAgent: request.headers.get("user-agent"),
  });
  await setSessionCookies(rawToken, csrfSecret, expiresAt);

  await writeAuditLog({ actor: user, action: "auth.login_success", entityType: "User", entityId: user.id, targetLabel: user.email, diff: { scope }, ip });

  return NextResponse.json({
    ok: true,
    scope,
    requiresMfaSetup: scope === "MFA_SETUP_ONLY",
    user: { id: user.id, email: user.email, name: user.name, role: user.role, totpEnabled: user.totpEnabled },
  });
}
