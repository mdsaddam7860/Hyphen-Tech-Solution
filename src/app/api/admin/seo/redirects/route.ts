import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidateRedirects } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { detectRedirectCycle } from "@/server/seo/redirect-resolver";
import { redirectSchema } from "@/server/validation/schemas";

export async function GET(request: Request) {
  try {
    await requireApiAuth(request, "seo:read");
    const redirects = await prisma.redirectRule.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json({ redirects });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiAuth(request, "redirects:write", { requireCsrf: true });
    const parsed = redirectSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid redirect." }, { status: 400 });

    const d = parsed.data;
    const dest = d.statusCode === 410 ? null : (d.destinationPath ?? null);

    if (dest) {
      const existing = await prisma.redirectRule.findMany({ select: { sourcePath: true, destinationPath: true, isActive: true } });
      if (detectRedirectCycle(d.sourcePath, dest, existing)) {
        return NextResponse.json({ error: "Redirect would create a loop." }, { status: 400 });
      }
    }

    const rule = await prisma.redirectRule.create({
      data: {
        sourcePath: d.sourcePath,
        destinationPath: dest,
        statusCode: d.statusCode,
        isActive: d.isActive,
        note: d.note ?? null,
        createdById: session.user.id,
      },
    });
    revalidateRedirects();
    await writeAuditLog({ actor: session.user, action: "seo.redirect_create", entityType: "RedirectRule", entityId: rule.id, targetLabel: `${rule.sourcePath} -> ${rule.destinationPath ?? "410"}`, ip: clientIpFromRequest(request) });
    return NextResponse.json({ redirect: rule }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
