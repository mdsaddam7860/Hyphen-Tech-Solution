import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { getMediaStorageAdapter } from "@/server/media/adapter";
import { mediaUpdateSchema } from "@/server/validation/schemas";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "media:write", { requireCsrf: true });
    const { id } = await context.params;
    const parsed = mediaUpdateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid media update." }, { status: 400 });

    const nextDec = parsed.data.isDecorative ?? false;
    if (!nextDec && parsed.data.altText !== undefined && !parsed.data.altText?.trim()) {
      return NextResponse.json({ error: "Alt text is required unless marked decorative." }, { status: 400 });
    }
    const asset = await prisma.mediaAsset.update({
      where: { id },
      data: {
        ...(parsed.data.altText !== undefined ? { altText: parsed.data.altText } : {}),
        ...(parsed.data.isDecorative !== undefined ? { isDecorative: parsed.data.isDecorative } : {}),
        ...(parsed.data.caption !== undefined ? { caption: parsed.data.caption } : {}),
      },
    });
    revalidatePublicSite();
    await writeAuditLog({ actor: session.user, action: "media.update", entityType: "MediaAsset", entityId: id, targetLabel: asset.filename, ip: clientIpFromRequest(request) });
    return NextResponse.json({ asset });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiAuth(request, "media:delete", { requireCsrf: true });
    const { id } = await context.params;
    const asset = await prisma.mediaAsset.findUnique({ where: { id } });
    if (!asset) return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    await prisma.mediaAsset.delete({ where: { id } });
    await getMediaStorageAdapter().delete(asset.storageKey).catch(() => undefined);
    revalidatePublicSite();
    await writeAuditLog({ actor: session.user, action: "media.delete", entityType: "MediaAsset", entityId: id, targetLabel: asset.filename, ip: clientIpFromRequest(request) });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
