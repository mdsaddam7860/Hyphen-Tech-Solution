import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revokeAllUserSessions } from "@/server/auth/session";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "users:manage", { requireCsrf: true });
    const { id } = await context.params;
    const count = await revokeAllUserSessions(id);
    await writeAuditLog({ actor: session.user, action: "user.sessions_revoked", entityType: "User", entityId: id, diff: { count }, ip: clientIpFromRequest(request) });
    return NextResponse.json({ ok: true, revoked: count });
  } catch (err) {
    return authErrorResponse(err);
  }
}
