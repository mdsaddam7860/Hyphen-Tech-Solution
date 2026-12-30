import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { faqUpdateSchema } from "@/server/validation/schemas";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "cms:write_draft", { requireCsrf: true });
    const { id } = await context.params;
    const parsed = faqUpdateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid FAQ update." }, { status: 400 });
    const item = await prisma.faqItem.update({
      where: { id },
      data: { ...parsed.data, updatedById: session.user.id },
    });
    revalidatePublicSite(["/"]);
    await writeAuditLog({ actor: session.user, action: "cms.faq_update", entityType: "FaqItem", entityId: id, targetLabel: item.question, ip: clientIpFromRequest(request) });
    return NextResponse.json({ item });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "cms:publish", { requireCsrf: true });
    const { id } = await context.params;
    await prisma.faqItem.delete({ where: { id } });
    revalidatePublicSite(["/"]);
    await writeAuditLog({ actor: session.user, action: "cms.faq_delete", entityType: "FaqItem", entityId: id, ip: clientIpFromRequest(request) });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
