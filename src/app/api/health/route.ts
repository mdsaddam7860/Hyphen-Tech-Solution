import { NextResponse } from "next/server";
import { isDbConfigured, prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const contentSource = process.env.CONTENT_SOURCE === "db" ? "db" : "file";
  let dbStatus: "ok" | "unconfigured" | "error" = isDbConfigured() ? "ok" : "unconfigured";
  if (isDbConfigured()) {
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      dbStatus = "error";
    }
  }
  const healthy = contentSource === "file" || dbStatus === "ok";
  return NextResponse.json({ status: healthy ? "ok" : "degraded", contentSource, db: dbStatus }, { status: healthy ? 200 : 503 });
}
