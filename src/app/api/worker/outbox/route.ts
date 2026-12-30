import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { processDueOutboxJobs } from "@/server/leads/outbox";

function validBearerToken(authHeader: string | null, expected: string): boolean {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false;
  const provided = Buffer.from(authHeader.slice("Bearer ".length).trim(), "utf8");
  const expectedBuf = Buffer.from(expected.trim(), "utf8");
  if (provided.length === 0 || provided.length !== expectedBuf.length) return false;
  return timingSafeEqual(provided, expectedBuf);
}

export async function POST(request: Request) {
  const expected = process.env.OUTBOX_WORKER_TOKEN?.trim() || "";
  if (!expected) {
    return NextResponse.json({ error: "Worker token not configured." }, { status: 503 });
  }
  if (!validBearerToken(request.headers.get("authorization"), expected)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const maxBatch = Math.min(100, Math.max(1, Number(process.env.OUTBOX_WORKER_MAX_BATCH || 20) || 20));
  const summary = await processDueOutboxJobs(maxBatch);
  return NextResponse.json({ ok: true, ...summary });
}
