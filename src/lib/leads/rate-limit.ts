import { isDbConfigured, prisma } from "@/server/db/prisma";
import { hmacIpHash } from "@/server/security/crypto";

const limits = {
  visitor: { max: 5, windowMs: 10 * 60 * 1000 },
  everyone: { max: 80, windowMs: 24 * 60 * 60 * 1000 },
};

const loginLimit = { max: 10, windowMs: 15 * 60 * 1000 };

// Fallback in-memory sliding window (used strictly in file-only local mode without DATABASE_URL)
const hits = new Map<string, number[]>();
const recent = (key: string, windowMs: number, now: number) => (hits.get(key) ?? []).filter((t) => now - t < windowMs);

export function allow(visitor: string, now = Date.now()): boolean {
  const own = recent(`v:${visitor}`, limits.visitor.windowMs, now);
  const all = recent("all", limits.everyone.windowMs, now);
  if (own.length >= limits.visitor.max || all.length >= limits.everyone.max) return false;
  hits.set(`v:${visitor}`, [...own, now]);
  hits.set("all", [...all, now]);
  if (hits.size > 1000) {
    for (const [key, times] of hits) {
      const last = times.at(-1);
      if (key !== "all" && last !== undefined && now - last >= limits.visitor.windowMs) hits.delete(key);
    }
  }
  return true;
}

/**
 * Persistent PostgreSQL-backed sliding-window rate limiter for enquiries (5/10m per IP hash, 80/24h global).
 * Survives process restarts and multi-worker deployments.
 */
export async function allowPersistent(visitorIp: string, now = new Date()): Promise<boolean> {
  if (!isDbConfigured()) return allow(visitorIp, now.getTime());

  const visitorScope = `enquiry:v:${hmacIpHash(visitorIp)}`;
  const globalScope = "enquiry:all";
  const visitorSince = new Date(now.getTime() - limits.visitor.windowMs);
  const globalSince = new Date(now.getTime() - limits.everyone.windowMs);

  try {
    // Periodic cleanup of expired events
    await prisma.rateLimitEvent.deleteMany({ where: { expiresAt: { lt: now } } });

    const [ownCount, globalCount] = await Promise.all([
      prisma.rateLimitEvent.count({ where: { scopeKey: visitorScope, createdAt: { gte: visitorSince } } }),
      prisma.rateLimitEvent.count({ where: { scopeKey: globalScope, createdAt: { gte: globalSince } } }),
    ]);

    if (ownCount >= limits.visitor.max || globalCount >= limits.everyone.max) return false;

    await prisma.rateLimitEvent.createMany({
      data: [
        { scopeKey: visitorScope, createdAt: now, expiresAt: new Date(now.getTime() + limits.visitor.windowMs) },
        { scopeKey: globalScope, createdAt: now, expiresAt: new Date(now.getTime() + limits.everyone.windowMs) },
      ],
    });
    return true;
  } catch {
    // Fallback to in-memory limiter if DB is temporarily unreachable
    return allow(visitorIp, now.getTime());
  }
}

export type LoginRateLimitStatus = {
  allowed: boolean;
  retryAfterSeconds: number;
};

/**
 * Read-only check against recent FAILED sign-in attempts only (10 failures / 15m per IP hash).
 * Successful logins and normal MFA step-1 prompts do NOT consume this budget.
 */
export async function checkLoginRateLimit(ip: string, now = new Date()): Promise<LoginRateLimitStatus> {
  if (!isDbConfigured()) return { allowed: true, retryAfterSeconds: 0 };
  try {
    const scope = `auth:login_fail:${hmacIpHash(ip)}`;
    const since = new Date(now.getTime() - loginLimit.windowMs);

    await prisma.rateLimitEvent.deleteMany({ where: { expiresAt: { lt: now } } });

    const count = await prisma.rateLimitEvent.count({
      where: { scopeKey: scope, createdAt: { gte: since } },
    });
    if (count < loginLimit.max) {
      return { allowed: true, retryAfterSeconds: 0 };
    }

    const oldest = await prisma.rateLimitEvent.findFirst({
      where: { scopeKey: scope, createdAt: { gte: since } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    });
    const resetAtMs = oldest ? oldest.createdAt.getTime() + loginLimit.windowMs : now.getTime() + loginLimit.windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - now.getTime()) / 1000));
    return { allowed: false, retryAfterSeconds };
  } catch {
    return { allowed: true, retryAfterSeconds: 0 };
  }
}

/**
 * Records one failed authentication event (unknown/inactive email, bad password, or bad MFA code).
 */
export async function recordFailedLoginAttempt(ip: string, now = new Date()): Promise<void> {
  if (!isDbConfigured()) return;
  try {
    const scope = `auth:login_fail:${hmacIpHash(ip)}`;
    await prisma.rateLimitEvent.create({
      data: {
        scopeKey: scope,
        createdAt: now,
        expiresAt: new Date(now.getTime() + loginLimit.windowMs),
      },
    });
  } catch {
    // Non-fatal: do not crash auth response if limiter write fails transiently
  }
}

/** Backwards-compatible wrapper that checks without recording a failure. */
export async function allowLoginAttempt(ip: string, now = new Date()): Promise<boolean> {
  return (await checkLoginRateLimit(ip, now)).allowed;
}
