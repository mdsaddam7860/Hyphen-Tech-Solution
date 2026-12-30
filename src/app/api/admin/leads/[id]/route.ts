import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";
import { leadUpdateSchema } from "@/server/validation/schemas";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireApiAuth(request, "leads:read");
    const { id } = await context.params;
    const lead = await prisma.lead.findUnique({
      where: { id },
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
        notes: { orderBy: { createdAt: "desc" }, include: { author: { select: { name: true, email: true } } } },
        outboxJobs: { orderBy: { channel: "asc" } },
        deliveryAttempts: { orderBy: { createdAt: "desc" }, take: 30 },
      },
    });
    if (!lead) return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    return NextResponse.json({ lead });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "leads:write", { requireCsrf: true });
    const { id } = await context.params;
    const parsed = leadUpdateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid lead update." }, { status: 400 });

    const d = parsed.data;
    const updated = await prisma.lead.update({
      where: { id },
      data: {
        ...(d.status !== undefined ? { status: d.status } : {}),
        ...(d.assignedToId !== undefined ? { assignedToId: d.assignedToId } : {}),
        ...(d.nextFollowUpAt !== undefined ? { nextFollowUpAt: d.nextFollowUpAt ? new Date(d.nextFollowUpAt) : null } : {}),
      },
    });
    await writeAuditLog({ actor: session.user, action: "lead.update", entityType: "Lead", entityId: id, targetLabel: updated.referenceCode, diff: d, ip: clientIpFromRequest(request) });
    return NextResponse.json({ lead: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
