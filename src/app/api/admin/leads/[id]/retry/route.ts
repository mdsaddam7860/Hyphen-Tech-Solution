import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { dispatchOutboxJob } from "@/server/leads/outbox";

const retrySchema = z.object({ channel: z.enum(["RESEND_INTERNAL", "TWENTY_CRM_SYNC"]) }).strip();

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "leads:retry", { requireCsrf: true });
    const { id } = await context.params;
    const parsed = retrySchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid delivery channel." }, { status: 400 });

    const result = await dispatchOutboxJob(id, parsed.data.channel, "MANUAL_RETRY", session.user.id);
    await writeAuditLog({
      actor: session.user,
      action: parsed.data.channel === "TWENTY_CRM_SYNC" ? "lead.twenty_crm_retry" : "lead.email_retry",
      entityType: "Lead",
      entityId: id,
      diff: { channel: parsed.data.channel, ...result },
      ip: clientIpFromRequest(request),
    });
    return NextResponse.json({ result });
  } catch (err) {
    return authErrorResponse(err);
  }
}
