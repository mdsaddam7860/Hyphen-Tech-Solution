import { NextResponse } from "next/server";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { isProductionSite } from "@/server/config/env";

export async function POST(request: Request) {
  try {
    await requireApiAuth(request, "preview:toggle", { requireCsrf: true });
    if (isProductionSite()) {
      return NextResponse.json({ error: "Preview mode is disabled in production." }, { status: 403 });
    }
    return NextResponse.json({
      ok: true,
      previewHeld: process.env.PREVIEW_HELD === "1",
      approvalScenario: process.env.APPROVAL_SCENARIO || null,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
