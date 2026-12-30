import "server-only";
import { revalidatePath } from "next/cache";
import { invalidateContentCache } from "./provider";
import { invalidateRedirectCache } from "@/server/seo/redirect-resolver";

const CORE_HUB_PATHS = [
  "/",
  "/services",
  "/platforms",
  "/integrations",
  "/industries",
  "/blog",
  "/case-studies",
  "/contact",
  "/uae",
  "/india",
];

export function revalidatePublicSite(paths: string[] = [], options: { redirects?: boolean } = {}): void {
  invalidateContentCache();
  if (options.redirects) {
    invalidateRedirectCache();
  }
  try {
    revalidatePath("/", "layout");
    revalidatePath("/sitemap.xml");
    revalidatePath("/robots.txt");
    const unique = new Set<string>([...CORE_HUB_PATHS, ...paths]);
    for (const p of unique) {
      if (p && p.startsWith("/")) {
        revalidatePath(p, "page");
      }
    }
  } catch {
    // Safe no-op when invoked outside Next.js request context (e.g. CLI scripts / unit tests)
  }
}

export function revalidateRedirects(): void {
  invalidateRedirectCache();
  try {
    revalidatePath("/", "layout");
  } catch {
    // Safe no-op outside Next.js request context
  }
}
