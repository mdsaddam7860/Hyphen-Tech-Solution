import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

const AES_ALGO = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function parseKey(raw: string, label: string): Buffer {
  const trimmed = raw.trim();
  let buf: Buffer;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    buf = Buffer.from(trimmed, "hex");
  } else {
    buf = Buffer.from(trimmed, "base64");
  }
  if (buf.length !== 32) {
    throw new Error(`${label} must decode to exactly 32 bytes (256 bits).`);
  }
  return buf;
}

function getKeyRing(): { currentVersion: number; keys: Map<number, Buffer> } {
  const currentRaw = process.env.APP_ENCRYPTION_KEY;
  if (!currentRaw) {
    throw new Error("APP_ENCRYPTION_KEY is not configured.");
  }
  const currentVersion = Number.parseInt(process.env.APP_ENCRYPTION_KEY_VERSION || "1", 10);
  if (!Number.isFinite(currentVersion) || currentVersion < 1) {
    throw new Error("APP_ENCRYPTION_KEY_VERSION must be a positive integer.");
  }
  const keys = new Map<number, Buffer>();
  keys.set(currentVersion, parseKey(currentRaw, "APP_ENCRYPTION_KEY"));

  const prevRaw = process.env.APP_ENCRYPTION_KEYS_PREV;
  if (prevRaw && prevRaw.trim()) {
    const parsed = JSON.parse(prevRaw) as Record<string, string>;
    for (const [verStr, keyVal] of Object.entries(parsed)) {
      const ver = Number.parseInt(verStr, 10);
      if (Number.isFinite(ver) && ver >= 1 && typeof keyVal === "string") {
        keys.set(ver, parseKey(keyVal, `APP_ENCRYPTION_KEYS_PREV[${verStr}]`));
      }
    }
  }
  return { currentVersion, keys };
}

export function encryptSecret(plaintext: string): { payload: string; keyVersion: number } {
  const { currentVersion, keys } = getKeyRing();
  const key = keys.get(currentVersion);
  if (!key) throw new Error("Missing current encryption key.");
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(AES_ALGO, key, iv, { authTagLength: TAG_BYTES });
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    keyVersion: currentVersion,
    payload: `v${currentVersion}:${iv.toString("base64")}:${tag.toString("base64")}:${ciphertext.toString("base64")}`,
  };
}

export function decryptSecret(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || !parts[0]?.startsWith("v")) {
    throw new Error("Invalid encrypted secret format.");
  }
  const version = Number.parseInt(parts[0].slice(1), 10);
  const ivB64 = parts[1];
  const tagB64 = parts[2];
  const ctB64 = parts[3];
  if (!Number.isFinite(version) || !ivB64 || !tagB64 || ctB64 === undefined) {
    throw new Error("Malformed encrypted secret payload.");
  }
  const { keys } = getKeyRing();
  const key = keys.get(version);
  if (!key) throw new Error(`Missing encryption key version ${version}.`);
  const iv = Buffer.from(ivB64, "base64");
  const tag = Buffer.from(tagB64, "base64");
  const ct = Buffer.from(ctB64, "base64");
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
    throw new Error("Invalid IV or auth tag length.");
  }
  const decipher = createDecipheriv(AES_ALGO, key, iv, { authTagLength: TAG_BYTES });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

export function hmacIpHash(ip: string): string {
  const explicit = process.env.IP_HASH_SECRET?.trim();
  let key: Buffer;
  if (explicit && explicit.length >= 16) {
    key = Buffer.from(explicit, "utf8");
  } else if (process.env.APP_ENCRYPTION_KEY) {
    const master = parseKey(process.env.APP_ENCRYPTION_KEY, "APP_ENCRYPTION_KEY");
    key = Buffer.from(hkdfSync("sha256", master, Buffer.alloc(0), Buffer.from("hyphen-ip-hash-v1"), 32));
  } else {
    // Non-production fallback for unit tests / file mode only
    if (process.env.SITE_ENV === "production") {
      throw new Error("IP_HASH_SECRET or APP_ENCRYPTION_KEY is required in production.");
    }
    key = createHash("sha256").update("hyphen-dev-ip-hash-fallback").digest();
  }
  return createHmac("sha256", key).update(ip.trim().toLowerCase(), "utf8").digest("hex").slice(0, 32);
}

export function isEncryptionConfigured(): boolean {
  try {
    getKeyRing();
    return true;
  } catch {
    return false;
  }
}
