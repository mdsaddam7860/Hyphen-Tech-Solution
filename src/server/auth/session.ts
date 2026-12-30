import "server-only";
import { cookies } from "next/headers";
import type { Role, SessionScope } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { shouldUseSecureCookies } from "@/server/config/env";
import { hmacIpHash, randomToken, sha256Hex } from "@/server/security/crypto";

export const SESSION_COOKIE_NAME = "hyphen_admin_session";
export const CSRF_COOKIE_NAME = "hyphen_admin_csrf";

const IDLE_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8 hours
const ABSOLUTE_TIMEOUT_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export type AuthSession = {
  sessionId: string;
  scope: SessionScope;
  csrfSecret: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: Role;
    totpEnabled: boolean;
    mustChangePassword: boolean;
    isActive: boolean;
  };
};

export async function createSession(params: {
  userId: string;
  scope: SessionScope;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<{ rawToken: string; csrfSecret: string; expiresAt: Date }> {
  const rawToken = randomToken(32);
  const csrfSecret = randomToken(24);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + ABSOLUTE_TIMEOUT_MS);

  await prisma.session.create({
    data: {
      userId: params.userId,
      tokenHash,
      csrfSecret,
      scope: params.scope,
      ipHash: params.ip ? hmacIpHash(params.ip) : null,
      userAgent: params.userAgent ? params.userAgent.slice(0, 300) : null,
      expiresAt,
    },
  });

  return { rawToken, csrfSecret, expiresAt };
}

export async function rotateSession(oldSessionId: string, params: {
  userId: string;
  scope: SessionScope;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<{ rawToken: string; csrfSecret: string; expiresAt: Date }> {
  await prisma.session.update({
    where: { id: oldSessionId },
    data: { revokedAt: new Date() },
  });
  return createSession(params);
}

export async function revokeSessionById(sessionId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllUserSessions(userId: string): Promise<number> {
  const res = await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return res.count;
}

export async function setSessionCookies(rawToken: string, csrfSecret: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  const secure = shouldUseSecureCookies();
  store.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  // CSRF double-submit token cookie readable by Admin client fetch helper
  store.set(CSRF_COOKIE_NAME, csrfSecret, {
    httpOnly: false,
    secure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookies(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, "", { httpOnly: true, secure: shouldUseSecureCookies(), sameSite: "lax", path: "/", maxAge: 0 });
  store.set(CSRF_COOKIE_NAME, "", { httpOnly: false, secure: shouldUseSecureCookies(), sameSite: "lax", path: "/", maxAge: 0 });
}

export async function loadSessionFromCookies(): Promise<AuthSession | null> {
  const store = await cookies();
  const rawToken = store.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  try {
    const tokenHash = sha256Hex(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            totpEnabled: true,
            mustChangePassword: true,
            isActive: true,
            deletedAt: true,
          },
        },
      },
    });
    if (!session || session.revokedAt) return null;
    if (!session.user.isActive || session.user.deletedAt) return null;

    const now = Date.now();
    if (session.expiresAt.getTime() <= now) return null;
    if (now - session.lastActiveAt.getTime() > IDLE_TIMEOUT_MS) {
      await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } }).catch(() => undefined);
      return null;
    }

    // Touch lastActiveAt / lastSeenAt gently (at most once per 2 min)
    if (now - session.lastActiveAt.getTime() > 2 * 60 * 1000) {
      await prisma.$transaction([
        prisma.session.update({ where: { id: session.id }, data: { lastActiveAt: new Date() } }),
        prisma.user.update({ where: { id: session.user.id }, data: { lastSeenAt: new Date() } }),
      ]).catch(() => undefined);
    }

    return {
      sessionId: session.id,
      scope: session.scope,
      csrfSecret: session.csrfSecret,
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: session.user.role,
        totpEnabled: session.user.totpEnabled,
        mustChangePassword: session.user.mustChangePassword,
        isActive: session.user.isActive,
      },
    };
  } catch {
    return null;
  }
}
