import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";
import { encryptSecret } from "@/server/security/crypto";
import { buildOtpAuthUri, generateBackupCodes, generateQrDataUrl, generateTotpSecret } from "@/server/security/totp";

export async function POST(request: Request) {
  try {
    const session = await requireApiAuth(request, null, { allowMfaSetupScope: true, requireCsrf: true });
    const secret = generateTotpSecret();
    const { payload, keyVersion } = encryptSecret(secret);
    const { plain, hashes } = generateBackupCodes(8);
    const otpAuthUri = buildOtpAuthUri(session.user.email, secret);
    const qrDataUrl = await generateQrDataUrl(otpAuthUri);

    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        totpSecretEnc: payload,
        totpKeyVersion: keyVersion,
        totpBackupCodesHash: hashes,
        totpEnabled: false,
      },
    });

    await writeAuditLog({ actor: session.user, action: "auth.mfa_setup_started", entityType: "User", entityId: session.user.id, targetLabel: session.user.email, ip: clientIpFromRequest(request) });

    return NextResponse.json({ ok: true, secret, otpAuthUri, qrDataUrl, backupCodes: plain });
  } catch (err) {
    return authErrorResponse(err);
  }
}
