import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";
import { getMediaStorageAdapter } from "@/server/media/adapter";

export async function GET(request: Request) {
  try {
    await requireApiAuth(request, "media:read");
    const assets = await prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json({ assets });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireApiAuth(request, "media:write", { requireCsrf: true });
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Attach a file." }, { status: 400 });
    }
    const altText = String(form.get("altText") ?? "").trim();
    const isDecorative = form.get("isDecorative") === "true" || form.get("isDecorative") === "on";
    if (!isDecorative && !altText) {
      return NextResponse.json({ error: "Alt text is required unless the image is marked decorative." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const adapter = getMediaStorageAdapter();
    const stored = await adapter.put({ filename: file.name, mimeType: file.type, buffer });

    const asset = await prisma.mediaAsset.create({
      data: {
        filename: file.name.slice(0, 200),
        storageKey: stored.storageKey,
        provider: stored.provider,
        publicUrl: stored.publicUrl,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        altText: isDecorative ? null : altText,
        isDecorative,
        caption: String(form.get("caption") ?? "").trim() || null,
        uploadedById: session.user.id,
      },
    });

    await writeAuditLog({ actor: session.user, action: "media.upload", entityType: "MediaAsset", entityId: asset.id, targetLabel: asset.filename, ip: clientIpFromRequest(request) });
    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && !("status" in err)) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return authErrorResponse(err);
  }
}
