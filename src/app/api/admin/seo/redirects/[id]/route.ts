import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidateRedirects } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { detectRedirectCycle } from "@/server/seo/redirect-resolver";
import { redirectSchema } from "@/server/validation/schemas";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "redirects:write", { requireCsrf: true });
    const { id } = await context.params;
    const parsed = redirectSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid redirect." }, { status: 400 });
    const d = parsed.data;
    const dest = d.statusCode === 410 ? null : (d.destinationPath ?? null);

    if (dest) {
      const existing = await prisma.redirectRule.findMany({
        where: { NOT: { id } },
        select: { sourcePath: true, destinationPath: true, isActive: true },
      });
      if (detectRedirectCycle(d.sourcePath, dest, existing)) {
        return NextResponse.json({ error: "Redirect would create a loop." }, { status: 400 });
      }
    }

    const rule = await prisma.redirectRule.update({
      where: { id },
      data: { sourcePath: d.sourcePath, destinationPath: dest, statusCode: d.statusCode, isActive: d.isActive, note: d.note ?? null },
    });
    revalidateRedirects();
    await writeAuditLog({ actor: session.user, action: "seo.redirect_update", entityType: "RedirectRule", entityId: id, targetLabel: rule.sourcePath, ip: clientIpFromRequest(request) });
    return NextResponse.json({ redirect: rule });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "redirects:write", { requireCsrf: true });
    const { id } = await context.params;
    const rule = await prisma.redirectRule.delete({ where: { id } });
    revalidateRedirects();
    await writeAuditLog({ actor: session.user, action: "seo.redirect_delete", entityType: "RedirectRule", entityId: id, targetLabel: rule.sourcePath, ip: clientIpFromRequest(request) });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
