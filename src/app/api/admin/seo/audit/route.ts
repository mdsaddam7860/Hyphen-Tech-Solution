import { NextResponse } from "next/server";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";

export async function GET(request: Request) {
  try {
    await requireApiAuth(request, "seo:read");
    const entries = await prisma.contentEntry.findMany({
      where: { deletedAt: null },
      orderBy: [{ kind: "asc" }, { path: "asc" }],
      select: {
        id: true,
        kind: true,
        path: true,
        title: true,
        workflowStatus: true,
        createdById: true,
        seoMetadata: {
          include: { ogImageAsset: { select: { id: true, publicUrl: true, filename: true } } },
        },
      },
    });
    const redirects = await prisma.redirectRule.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json({ entries, redirects });
  } catch (err) {
    return authErrorResponse(err);
  }
}
