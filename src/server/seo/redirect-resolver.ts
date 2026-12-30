import "server-only";
import { isDbContentEnabled, prisma } from "@/server/db/prisma";

export type ResolvedRedirect = {
  sourcePath: string;
  destinationPath: string | null;
  statusCode: number;
};

type RedirectCacheState = {
  version: number;
  at: number;
  map: Map<string, ResolvedRedirect & { id: string }>;
};

const g = globalThis as unknown as { __hyphenRedirectCache?: RedirectCacheState | null };
const TTL_MS = 10_000;

export function invalidateRedirectCache(): void {
  g.__hyphenRedirectCache = null;
}

export async function lookupRedirect(pathname: string): Promise<(ResolvedRedirect & { id: string }) | null> {
  if (!isDbContentEnabled()) return null;
  const normalized = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1).toLowerCase() : pathname.toLowerCase();

  try {
    const cached = g.__hyphenRedirectCache;
    if (!cached || Date.now() - cached.at > TTL_MS) {
      const rules = await prisma.redirectRule.findMany({
        where: { isActive: true },
        select: { id: true, sourcePath: true, destinationPath: true, statusCode: true },
      });
      const map = new Map<string, ResolvedRedirect & { id: string }>();
      for (const r of rules) {
        map.set(r.sourcePath.toLowerCase(), r);
      }
      g.__hyphenRedirectCache = {
        version: (cached?.version ?? 0) + 1,
        at: Date.now(),
        map,
      };
    }
    const match = g.__hyphenRedirectCache!.map.get(normalized);
    if (!match) return null;

    // Best-effort hit tracking (non-blocking)
    void prisma.redirectRule
      .update({
        where: { id: match.id },
        data: { hitCount: { increment: 1 }, lastHitAt: new Date() },
      })
      .catch(() => undefined);

    return match;
  } catch {
    return null;
  }
}

export function detectRedirectCycle(
  newSource: string,
  newDestination: string,
  existingRules: { sourcePath: string; destinationPath: string | null; isActive: boolean }[],
): boolean {
  const graph = new Map<string, string>();
  for (const r of existingRules) {
    if (r.isActive && r.destinationPath && r.destinationPath.startsWith("/")) {
      graph.set(r.sourcePath.toLowerCase(), r.destinationPath.toLowerCase());
    }
  }
  const src = newSource.toLowerCase();
  const dst = newDestination.toLowerCase();
  if (!dst.startsWith("/")) return false;
  if (src === dst) return true;
  graph.set(src, dst);

  let current: string | undefined = dst;
  const visited = new Set<string>([src]);
  let hops = 0;
  while (current && hops < 20) {
    if (visited.has(current)) return true;
    visited.add(current);
    current = graph.get(current);
    hops++;
  }
  return false;
}
