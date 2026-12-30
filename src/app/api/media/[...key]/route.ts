import { NextResponse } from "next/server";
import { LocalFsMediaAdapter, sanitizeKeyPath } from "@/server/media/adapter";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ key: string[] }> }) {
  try {
    const { key } = await context.params;
    const storageKey = sanitizeKeyPath(key.join("/"));
    const adapter = new LocalFsMediaAdapter(process.env.MEDIA_LOCAL_DIR || "./data/uploads");
    const { buffer, contentType } = await adapter.get(storageKey);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Disposition": contentType === "application/pdf" ? "inline" : "inline",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
