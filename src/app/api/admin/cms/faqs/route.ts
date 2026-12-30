import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { faqSchema } from "@/server/validation/schemas";

export async function GET(request: Request) {
  try {
    await requireApiAuth(request, "cms:read");
    const items = await prisma.faqItem.findMany({ orderBy: [{ scope: "asc" }, { sortOrder: "asc" }] });
    return NextResponse.json({ items });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiAuth(request, "cms:write_draft", { requireCsrf: true });
    const parsed = faqSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid FAQ." }, { status: 400 });
    const item = await prisma.faqItem.create({
      data: { ...parsed.data, updatedById: session.user.id },
    });
    revalidatePublicSite(["/"]);
    await writeAuditLog({ actor: session.user, action: "cms.faq_create", entityType: "FaqItem", entityId: item.id, targetLabel: item.question, ip: clientIpFromRequest(request) });
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
