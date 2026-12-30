import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";
import { checkTwentyHealth } from "@/server/leads/twenty-crm";
import { getResendConfig } from "@/server/leads/outbox";
import { readS3ConfigFromEnv } from "@/server/media/adapter";

const schema = z.object({ target: z.enum(["db", "resend", "twenty_crm", "storage"]) }).strip();

export async function POST(request: Request) {
  try {
    const session = await requireApiAuth(request, "integrations:test", { requireCsrf: true });
    const parsed = schema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid target." }, { status: 400 });

    const target = parsed.data.target;
    let ok = false;
    let message = "";
    let statusCode: string | undefined;

    if (target === "db") {
      await prisma.$queryRaw`SELECT 1`;
      ok = true;
      message = "PostgreSQL connection healthy.";
    } else if (target === "resend") {
      const cfg = await getResendConfig();
      ok = Boolean(cfg);
      message = cfg ? "Resend key, FROM, and TO configured (no email sent)." : "Missing RESEND_API_KEY, ENQUIRY_TO, or ENQUIRY_FROM.";
    } else if (target === "twenty_crm") {
      const health = await checkTwentyHealth();
      statusCode = health.status;
      ok = health.status === "CONNECTED";
      message = health.message;
    } else if (target === "storage") {
      if (process.env.MEDIA_STORAGE_PROVIDER === "s3") {
        readS3ConfigFromEnv();
        ok = true;
        message = "S3-compatible configuration validated.";
      } else {
        ok = true;
        message = `Local filesystem adapter active (${process.env.MEDIA_LOCAL_DIR || "./data/uploads"}).`;
      }
    }

    await writeAuditLog({ actor: session.user, action: "integration.health_test", entityType: "Integration", targetLabel: target, diff: { ok, statusCode, message }, ip: clientIpFromRequest(request) });
    return NextResponse.json({ ok, target, status: statusCode, message });
  } catch (err) {
    return authErrorResponse(err);
  }
}
