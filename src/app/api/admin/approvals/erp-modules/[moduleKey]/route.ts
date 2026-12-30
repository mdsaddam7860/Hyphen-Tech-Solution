import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { approvalUpdateSchema } from "@/server/validation/schemas";

export async function PATCH(request: Request, context: { params: Promise<{ moduleKey: string }> }) {
  try {
    const session = await requireApiAuth(request, "approvals:write", { requireCsrf: true });
    const { moduleKey } = await context.params;
    const parsed = approvalUpdateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid ERP approval." }, { status: 400 });

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const prev = await tx.erpModuleApproval.findUnique({ where: { moduleKey } });
      const next = await tx.erpModuleApproval.upsert({
        where: { moduleKey },
        create: {
          moduleKey,
          publish: d.publish,
          publicStatus: d.publicStatus,
          delivery: d.delivery,
          evidence: d.evidence,
          wordingApproved: d.wordingApproved,
          finalApproval: d.finalApproval,
          decisionSource: "ADMIN_UI",
          decidedById: session.user.id,
          decidedAt: new Date(),
        },
        update: {
          publish: d.publish,
          publicStatus: d.publicStatus,
          delivery: d.delivery,
          evidence: d.evidence,
          wordingApproved: d.wordingApproved,
          finalApproval: d.finalApproval,
          decisionSource: "ADMIN_UI",
          decidedById: session.user.id,
          decidedAt: new Date(),
        },
      });
      await tx.approvalHistory.create({
        data: {
          targetType: "ERP_MODULE",
          targetKey: moduleKey,
          previousStateJson: prev ? (prev as unknown as Prisma.InputJsonValue) : undefined,
          newStateJson: next as unknown as Prisma.InputJsonValue,
          reason: d.reason,
          actorId: session.user.id,
          actorEmailSnapshot: session.user.email,
          actorNameSnapshot: session.user.name,
        },
      });
      return next;
    });

    revalidatePublicSite();
    await writeAuditLog({ actor: session.user, action: "approval.erp_module_update", entityType: "ErpModuleApproval", entityId: updated.id, targetLabel: moduleKey, diff: { publish: d.publish, reason: d.reason }, ip: clientIpFromRequest(request) });
    return NextResponse.json({ approval: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
