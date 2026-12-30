import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { erpModuleUpdateSchema } from "@/server/validation/schemas";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "catalog:write", { requireCsrf: true });
    const { id } = await context.params;
    const parsed = erpModuleUpdateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid payload.", details: parsed.error.flatten() }, { status: 400 });
    const item = await prisma.erpModule.update({
      where: { id },
      data: {
        ...parsed.data,
        updatedById: session.user.id, // Server-injected ownership marker
      } as never,
    });
    revalidatePublicSite();
    await writeAuditLog({ actor: session.user, action: "catalog.erp-modules_update", entityType: "erpModule", entityId: id, targetLabel: String((item as Record<string, unknown>).title ?? id), ip: clientIpFromRequest(request) });
    return NextResponse.json({ item });
  } catch (err) {
    return authErrorResponse(err);
  }
}
