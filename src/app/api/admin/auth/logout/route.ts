import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { clearSessionCookies, revokeSessionById } from "@/server/auth/session";

export async function POST(request: Request) {
  try {
    const session = await requireApiAuth(request, null, { allowMfaSetupScope: true, requireCsrf: true });
    await revokeSessionById(session.sessionId);
    await clearSessionCookies();
    await writeAuditLog({ actor: session.user, action: "auth.logout", entityType: "User", entityId: session.user.id, targetLabel: session.user.email, ip: clientIpFromRequest(request) });
    return NextResponse.json({ ok: true });
  } catch (err) {
    // Still clear cookie on stale session logout attempts
    await clearSessionCookies().catch(() => undefined);
    return authErrorResponse(err);
  }
}
