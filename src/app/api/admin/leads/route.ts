import { NextResponse } from "next/server";
import type { LeadStatus, OutboxStatus } from "@prisma/client";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";

export async function GET(request: Request) {
  try {
    await requireApiAuth(request, "leads:read");
    const url = new URL(request.url);
    const status = url.searchParams.get("status") as LeadStatus | null;
    const hubspot = url.searchParams.get("hubspot") as OutboxStatus | null;
    const q = url.searchParams.get("q")?.trim() || "";

    const leads = await prisma.lead.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(hubspot ? { hubspotSyncStatus: hubspot } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
                { company: { contains: q, mode: "insensitive" } },
                { referenceCode: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
        outboxJobs: { select: { channel: true, status: true, attemptCount: true, lastError: true, nextRetryAt: true } },
      },
    });
    return NextResponse.json({ leads });
  } catch (err) {
    return authErrorResponse(err);
  }
}
