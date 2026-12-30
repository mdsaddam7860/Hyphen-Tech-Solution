import { NextResponse } from "next/server";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";

export async function GET(request: Request) {
  try {
    await requireApiAuth(request, "audit:read");
    const url = new URL(request.url);
    const action = url.searchParams.get("action")?.trim() || undefined;
    const entityType = url.searchParams.get("entityType")?.trim() || undefined;
    const logs = await prisma.auditLog.findMany({
      where: {
        ...(action ? { action: { contains: action, mode: "insensitive" } } : {}),
        ...(entityType ? { entityType } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({ logs });
  } catch (err) {
    return authErrorResponse(err);
  }
}
