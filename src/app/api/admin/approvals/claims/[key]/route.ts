import { NextResponse } from "next/server";
import type { ClaimKey, Prisma } from "@prisma/client";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { claimGateUpdateSchema } from "@/server/validation/schemas";

const VALID_KEYS = new Set<ClaimKey>(["WORKING_TERMS", "PRIOR_WORK", "TOOLKIT_LINK"]);

export async function PATCH(request: Request, context: { params: Promise<{ key: string }> }) {
  try {
    const session = await requireApiAuth(request, "claims:write", { requireCsrf: true });
    const { key } = await context.params;
    if (!VALID_KEYS.has(key as ClaimKey)) return NextResponse.json({ error: "Unknown claim key." }, { status: 404 });
    const claimKey = key as ClaimKey;

    const parsed = claimGateUpdateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid claim gate update." }, { status: 400 });

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const prev = await tx.claimGate.findUnique({ where: { key: claimKey } });
      const next = await tx.claimGate.update({
        where: { key: claimKey },
        data: {
          isConfirmed: d.isConfirmed,
          evidenceNote: d.evidenceNote,
          decisionSource: "ADMIN_UI",
          confirmedById: session.user.id,
          confirmedAt: new Date(),
        },
      });
      await tx.approvalHistory.create({
        data: {
          targetType: "CLAIM_GATE",
          targetKey: claimKey,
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
    await writeAuditLog({ actor: session.user, action: "approval.claim_gate_update", entityType: "ClaimGate", entityId: claimKey, targetLabel: claimKey, diff: { isConfirmed: d.isConfirmed, reason: d.reason }, ip: clientIpFromRequest(request) });
    return NextResponse.json({ claim: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
