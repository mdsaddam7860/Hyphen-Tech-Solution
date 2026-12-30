import "server-only";
import argon2 from "argon2";

const ARGON2_OPTIONS: argon2.Options & { type: 2 } = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MiB (OWASP recommended minimum is 19 MiB)
  timeCost: 3,
  parallelism: 1,
};

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export function validatePasswordStrength(password: string): { ok: true } | { ok: false; reason: string } {
  if (password.length < 12) return { ok: false, reason: "Password must be at least 12 characters long." };
  if (password.length > 128) return { ok: false, reason: "Password must be under 128 characters." };
  if (!/[a-z]/.test(password)) return { ok: false, reason: "Include at least one lowercase letter." };
  if (!/[A-Z]/.test(password)) return { ok: false, reason: "Include at least one uppercase letter." };
  if (!/\d/.test(password)) return { ok: false, reason: "Include at least one number." };
  if (!/[^A-Za-z0-9]/.test(password)) return { ok: false, reason: "Include at least one symbol." };
  return { ok: true };
}
