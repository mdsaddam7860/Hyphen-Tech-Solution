import "server-only";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { hasPermission, requiresMandatoryMfa, type Permission } from "./permissions";
import { type AuthSession, loadSessionFromCookies } from "./session";
import { verifyCsrfToken, verifyRequestOrigin } from "./csrf";

export class AuthError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function getSessionOrNull(): Promise<AuthSession | null> {
  return loadSessionFromCookies();
}

export async function requireApiAuth(
  request: Request | null,
  permission: Permission | null,
  options: { allowMfaSetupScope?: boolean; requireCsrf?: boolean } = {},
): Promise<AuthSession> {
  const session = await loadSessionFromCookies();
  if (!session) {
    throw new AuthError(401, "UNAUTHENTICATED", "Sign in required.");
  }

  // Enforce mandatory MFA for SUPER_ADMIN & ADMIN on every protected endpoint
  if (
    !options.allowMfaSetupScope &&
    (session.scope !== "FULL" || (requiresMandatoryMfa(session.user.role) && !session.user.totpEnabled))
  ) {
    throw new AuthError(403, "MFA_REQUIRED", "Two-step sign-in setup is required for your role.");
  }

  if (options.requireCsrf && request) {
    if (!verifyRequestOrigin(request)) {
      throw new AuthError(403, "INVALID_ORIGIN", "Request origin is not authorized.");
    }
    if (!verifyCsrfToken(request, session.csrfSecret)) {
      throw new AuthError(403, "INVALID_CSRF", "Missing or invalid CSRF token.");
    }
  }

  if (permission && !hasPermission(session.user.role, permission)) {
    throw new AuthError(403, "FORBIDDEN", "You do not have permission to perform this action.");
  }

  return session;
}

export async function requirePageAuth(permission?: Permission): Promise<AuthSession> {
  const session = await loadSessionFromCookies();
  if (!session) redirect("/admin/login");
  if (session.scope !== "FULL" || (requiresMandatoryMfa(session.user.role) && !session.user.totpEnabled)) {
    redirect("/admin/mfa-setup");
  }
  if (permission && !hasPermission(session.user.role, permission)) {
    redirect("/admin?error=forbidden");
  }
  return session;
}

export async function requireMfaSetupPageAuth(): Promise<AuthSession> {
  const session = await loadSessionFromCookies();
  if (!session) redirect("/admin/login");
  return session;
}

export function authErrorResponse(err: unknown): NextResponse {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
  }
  console.error("[admin-api] unexpected error:", err instanceof Error ? err.message : "unknown");
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export function isSameOriginOrReject(request: Request): boolean {
  return verifyRequestOrigin(request);
}
