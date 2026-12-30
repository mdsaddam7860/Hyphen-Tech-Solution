import "server-only";
import { safeEqualHex } from "@/server/security/crypto";

export function verifyRequestOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return false;

  const allowedHosts = new Set<string>([host.toLowerCase()]);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (siteUrl) {
    try {
      allowedHosts.add(new URL(siteUrl).host.toLowerCase());
    } catch {
      // ignore malformed URL
    }
  }

  const candidate = origin || referer;
  if (!candidate) {
    // Require Origin or Referer on all browser mutations
    return false;
  }
  try {
    const parsed = new URL(candidate);
    return allowedHosts.has(parsed.host.toLowerCase());
  } catch {
    return false;
  }
}

export function verifyCsrfToken(request: Request, sessionCsrfSecret: string): boolean {
  const headerToken = request.headers.get("x-csrf-token") ?? "";
  if (!headerToken || !sessionCsrfSecret) return false;
  return safeEqualHex(headerToken, sessionCsrfSecret);
}
