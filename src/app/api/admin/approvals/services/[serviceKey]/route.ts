import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { approvalUpdateSchema } from "@/server/validation/schemas";

export async function PATCH(request: Request, context: { params: Promise<{ serviceKey: string }> }) {
  try {
    const session = await requireApiAuth(request, "approvals:write", { requireCsrf: true });
    const { serviceKey } = await context.params;
    const parsed = approvalUpdateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid approval update." }, { status: 400 });

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const prev = await tx.serviceApproval.findUnique({ where: { serviceKey } });
      const next = await tx.serviceApproval.upsert({
        where: { serviceKey },
        create: {
          serviceKey,
          publish: d.publish,
          publicStatus: d.publicStatus,
          delivery: d.delivery,
          evidence: d.evidence,
          wordingApproved: d.wordingApproved,
          finalApproval: d.finalApproval,
          decisionSource: "ADMIN_UI", // Protects from future re-seeds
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
          targetType: "SERVICE",
          targetKey: serviceKey,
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
    await writeAuditLog({ actor: session.user, action: "approval.service_update", entityType: "ServiceApproval", entityId: updated.id, targetLabel: serviceKey, diff: { publish: d.publish, publicStatus: d.publicStatus, reason: d.reason }, ip: clientIpFromRequest(request) });
    return NextResponse.json({ approval: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
