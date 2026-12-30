import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";
import { leadNoteSchema } from "@/server/validation/schemas";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "leads:write", { requireCsrf: true });
    const { id } = await context.params;
    const parsed = leadNoteSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Note cannot be empty." }, { status: 400 });

    const note = await prisma.leadNote.create({
      data: { leadId: id, authorId: session.user.id, body: parsed.data.body },
      include: { author: { select: { name: true, email: true } } },
    });
    await writeAuditLog({ actor: session.user, action: "lead.note_added", entityType: "Lead", entityId: id, ip: clientIpFromRequest(request) });
    return NextResponse.json({ note }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
