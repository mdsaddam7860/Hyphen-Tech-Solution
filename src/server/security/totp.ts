import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import { sha256Hex } from "./crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PERIOD_SECONDS = 30;
const DIGITS = 6;

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31] ?? "";
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31] ?? "";
  }
  return out;
}

export function base32Decode(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/=+$/g, "").replace(/\s+/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error("Invalid base32 character in TOTP secret.");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function generateTotpCode(secretBase32: string, timestampMs = Date.now(), periodSeconds = PERIOD_SECONDS): string {
  const key = base32Decode(secretBase32);
  const counter = Math.floor(timestampMs / 1000 / periodSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", key).update(counterBuf).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const code =
    (((hmac[offset] ?? 0) & 0x7f) << 24) |
    (((hmac[offset + 1] ?? 0) & 0xff) << 16) |
    (((hmac[offset + 2] ?? 0) & 0xff) << 8) |
    ((hmac[offset + 3] ?? 0) & 0xff);
  return String(code % 10 ** DIGITS).padStart(DIGITS, "0");
}

export function verifyTotpCode(secretBase32: string, code: string, timestampMs = Date.now(), windowSteps = 1): boolean {
  const normalized = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;
  const candidate = Buffer.from(normalized, "utf8");
  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    const expected = Buffer.from(generateTotpCode(secretBase32, timestampMs + delta * PERIOD_SECONDS * 1000), "utf8");
    if (expected.length === candidate.length && timingSafeEqual(expected, candidate)) {
      return true;
    }
  }
  return false;
}

export function buildOtpAuthUri(email: string, secretBase32: string, issuer = "Hyphen Tech Solution"): string {
  const label = encodeURIComponent(`${issuer}:${email}`);
  const iss = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${secretBase32}&issuer=${iss}&algorithm=SHA1&digits=${DIGITS}&period=${PERIOD_SECONDS}`;
}

export async function generateQrDataUrl(otpAuthUri: string): Promise<string> {
  return QRCode.toDataURL(otpAuthUri, { width: 220, margin: 1, errorCorrectionLevel: "M" });
}

export function generateBackupCodes(count = 8): { plain: string[]; hashes: string[] } {
  const plain: string[] = [];
  const hashes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = randomBytes(5).toString("hex").toUpperCase();
    const formatted = `${raw.slice(0, 5)}-${raw.slice(5, 10)}`;
    plain.push(formatted);
    hashes.push(sha256Hex(formatted.replace(/-/g, "")));
  }
  return { plain, hashes };
}

export function consumeBackupCode(code: string, storedHashes: string[]): { matched: boolean; remainingHashes: string[] } {
  const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (normalized.length < 8) return { matched: false, remainingHashes: storedHashes };
  const target = Buffer.from(sha256Hex(normalized), "utf8");
  let matchIndex = -1;
  for (let i = 0; i < storedHashes.length; i++) {
    const h = Buffer.from(storedHashes[i] ?? "", "utf8");
    if (h.length === target.length && timingSafeEqual(h, target)) {
      matchIndex = i;
    }
  }
  if (matchIndex === -1) return { matched: false, remainingHashes: storedHashes };
  return { matched: true, remainingHashes: storedHashes.filter((_, idx) => idx !== matchIndex) };
}
