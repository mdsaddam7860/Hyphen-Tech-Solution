import { NextResponse } from "next/server";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { listPermissionsForRole } from "@/server/auth/permissions";

export async function GET(request: Request) {
  try {
    const session = await requireApiAuth(request, null, { allowMfaSetupScope: true });
    return NextResponse.json({
      user: session.user,
      scope: session.scope,
      csrfToken: session.csrfSecret,
      permissions: listPermissionsForRole(session.user.role),
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
