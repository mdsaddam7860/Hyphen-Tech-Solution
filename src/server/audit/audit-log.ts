import "server-only";
import type { Prisma, Role } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { hmacIpHash } from "@/server/security/crypto";

const SENSITIVE_KEY_PATTERN = /(password|secret|token|apikey|api_key|authorization|encryptedvalue|totpsecret|cookie|csrf|backupcode)/i;

export function redactForAudit(value: unknown, depth = 0): unknown {
  if (depth > 5) return "[truncated]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => redactForAudit(item, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY_PATTERN.test(k) ? "[REDACTED]" : redactForAudit(v, depth + 1);
    }
    return out;
  }
  return String(value);
}

export async function writeAuditLog(params: {
  actor?: { id: string; role: Role; email: string; name: string } | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  targetLabel?: string | null;
  diff?: unknown;
  ip?: string | null;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actor?.id ?? null,
        actorRole: params.actor?.role ?? null,
        actorEmailSnapshot: params.actor?.email ?? null,
        actorNameSnapshot: params.actor?.name ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        targetLabel: params.targetLabel ?? null,
        diffJson: params.diff !== undefined ? (redactForAudit(params.diff) as Prisma.InputJsonValue) : undefined,
        ipHash: params.ip ? hmacIpHash(params.ip) : null,
      },
    });
  } catch (err) {
    console.error("[audit] failed to write AuditLog:", err instanceof Error ? err.message : "unknown");
  }
}

export function clientIpFromRequest(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || "unknown";
}
