import { type NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/server/auth/session-constants";
import { lookupRedirect } from "@/server/seo/redirect-resolver";

/**
 * Next.js 16 Proxy (runs on Node.js runtime by default).
 * Responsibilities:
 *   1. Attach noindex / no-store / X-Frame-Options headers on /admin/** and /api/admin/**.
 *   2. UX redirect to /admin/login if session cookie is absent on /admin/** browser routes.
 *   3. Execute active database RedirectRule entries (301/302/307/308/410) when CONTENT_SOURCE=db.
 *
 * SECURITY NOTE: Proxy is NOT the authorization boundary. Every Admin page, Server Action,
 * and /api/admin/* Route Handler independently validates session, MFA scope, CSRF, and RBAC.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    const isPublicAdminPage =
      pathname === "/admin/login" ||
      pathname.startsWith("/admin/invite/") ||
      pathname.startsWith("/api/admin/auth/login") ||
      pathname.startsWith("/api/admin/auth/accept-invite");

    if (pathname.startsWith("/admin") && !isPublicAdminPage && !request.cookies.get(SESSION_COOKIE_NAME)?.value) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      const redir = NextResponse.redirect(loginUrl);
      redir.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      redir.headers.set("Cache-Control", "no-store, max-age=0");
      return redir;
    }

    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.headers.set("Cache-Control", "no-store, max-age=0");
    res.headers.set("X-Frame-Options", "DENY");
    return res;
  }

  // Skip static & internal routes from redirect lookup
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/brand/") ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.png" ||
    pathname === "/opengraph-image" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml"
  ) {
    return NextResponse.next();
  }

  const rule = await lookupRedirect(pathname);
  if (rule) {
    if (rule.statusCode === 410) {
      return new NextResponse("Gone", { status: 410, headers: { "X-Robots-Tag": "noindex" } });
    }
    if (rule.destinationPath) {
      const target = rule.destinationPath.startsWith("https://")
        ? rule.destinationPath
        : new URL(rule.destinationPath, request.url);
      return NextResponse.redirect(target, rule.statusCode);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
