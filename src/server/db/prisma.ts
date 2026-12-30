import "server-only";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  __hyphenPrisma?: PrismaClient;
  __hyphenSourceNoticeShown?: boolean;
};

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.__hyphenPrisma) {
    globalForPrisma.__hyphenPrisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }
  return globalForPrisma.__hyphenPrisma;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getPrisma();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

export function getActiveContentSource(): "file" | "db" {
  const raw = process.env.CONTENT_SOURCE?.trim().toLowerCase();
  if (raw === "db" && Boolean(process.env.DATABASE_URL?.trim())) {
    return "db";
  }
  if (
    process.env.NODE_ENV === "development" &&
    Boolean(process.env.DATABASE_URL?.trim()) &&
    raw !== "db" &&
    !globalForPrisma.__hyphenSourceNoticeShown
  ) {
    globalForPrisma.__hyphenSourceNoticeShown = true;
    console.info(
      `[content] CONTENT_SOURCE is "${raw || "unset"}" — public pages are reading static files in src/content/*. Set CONTENT_SOURCE=db in .env.local to serve PostgreSQL updates.`,
    );
  }
  return "file";
}

export function isDbContentEnabled(): boolean {
  return getActiveContentSource() === "db";
}

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}
