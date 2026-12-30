import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

export type MediaPutInput = {
  filename: string;
  mimeType: string;
  buffer: Buffer;
};

export type MediaPutResult = {
  provider: "LOCAL" | "S3_COMPATIBLE";
  storageKey: string;
  publicUrl: string;
  mimeType: string;
  sizeBytes: number;
};

export interface MediaStorageAdapter {
  readonly provider: "LOCAL" | "S3_COMPATIBLE";
  put(input: MediaPutInput): Promise<MediaPutResult>;
  get(storageKey: string): Promise<{ buffer: Buffer; contentType?: string }>;
  delete(storageKey: string): Promise<void>;
}

const ALLOWED_MIME_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

export function validateMediaUpload(buffer: Buffer, declaredMime: string, maxBytes: number): { ok: true; mimeType: string; ext: string } | { ok: false; reason: string } {
  if (!buffer.length) return { ok: false, reason: "File is empty." };
  if (buffer.length > maxBytes) return { ok: false, reason: `File exceeds limit of ${Math.floor(maxBytes / (1024 * 1024))} MB.` };

  // Magic-byte sniffing (never trust declared Content-Type alone; SVG intentionally disallowed to prevent stored XSS)
  let detected: string | null = null;
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) detected = "image/png";
  else if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) detected = "image/jpeg";
  else if (buffer.length >= 12 && buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") detected = "image/webp";
  else if (buffer.length >= 6 && (buffer.subarray(0, 6).toString("ascii") === "GIF87a" || buffer.subarray(0, 6).toString("ascii") === "GIF89a")) detected = "image/gif";
  else if (buffer.length >= 4 && buffer.subarray(0, 4).toString("ascii") === "%PDF") detected = "application/pdf";

  if (!detected || !ALLOWED_MIME_EXT[detected]) {
    return { ok: false, reason: "Unsupported file format. Allowed: PNG, JPEG, WebP, GIF, PDF." };
  }
  if (declaredMime && declaredMime !== "application/octet-stream" && declaredMime !== detected) {
    return { ok: false, reason: "File content does not match declared MIME type." };
  }
  return { ok: true, mimeType: detected, ext: ALLOWED_MIME_EXT[detected]! };
}

function safeStorageKey(ext: string): string {
  const now = new Date();
  const ym = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  return `${ym}/${randomUUID()}.${ext}`;
}

export function sanitizeKeyPath(storageKey: string): string {
  const normalized = path.posix.normalize(storageKey.replace(/\\/g, "/")).replace(/^\/+/, "");
  if (!normalized || normalized.includes("..") || normalized.includes("\0") || !/^[a-zA-Z0-9/._-]+$/.test(normalized)) {
    throw new Error("Invalid storage key.");
  }
  return normalized;
}

export class LocalFsMediaAdapter implements MediaStorageAdapter {
  readonly provider = "LOCAL" as const;
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = path.resolve(baseDir);
  }

  private resolveSafe(storageKey: string): string {
    const clean = sanitizeKeyPath(storageKey);
    const full = path.resolve(this.baseDir, clean);
    if (!full.startsWith(this.baseDir + path.sep)) {
      throw new Error("Path traversal detected.");
    }
    return full;
  }

  async put(input: MediaPutInput): Promise<MediaPutResult> {
    const maxBytes = Number(process.env.MEDIA_MAX_UPLOAD_BYTES || 5 * 1024 * 1024);
    const check = validateMediaUpload(input.buffer, input.mimeType, maxBytes);
    if (!check.ok) throw new Error(check.reason);

    const storageKey = safeStorageKey(check.ext);
    const target = this.resolveSafe(storageKey);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, input.buffer, { mode: 0o640 });
    return {
      provider: "LOCAL",
      storageKey,
      publicUrl: `/api/media/${storageKey}`,
      mimeType: check.mimeType,
      sizeBytes: input.buffer.length,
    };
  }

  async get(storageKey: string): Promise<{ buffer: Buffer; contentType?: string }> {
    const target = this.resolveSafe(storageKey);
    const buffer = await readFile(target);
    const ext = path.extname(target).toLowerCase();
    const map: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".pdf": "application/pdf" };
    return { buffer, contentType: map[ext] };
  }

  async delete(storageKey: string): Promise<void> {
    const target = this.resolveSafe(storageKey);
    await unlink(target).catch((err: NodeJS.ErrnoException) => {
      if (err.code !== "ENOENT") throw err;
    });
  }
}

export type S3CompatibleConfig = {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
  publicBaseUrl: string;
};

export function readS3ConfigFromEnv(): S3CompatibleConfig {
  const endpoint = process.env.MEDIA_S3_ENDPOINT?.trim() || "";
  const region = process.env.MEDIA_S3_REGION?.trim() || "auto";
  const bucket = process.env.MEDIA_S3_BUCKET?.trim() || "";
  const accessKeyId = process.env.MEDIA_S3_ACCESS_KEY_ID?.trim() || "";
  const secretAccessKey = process.env.MEDIA_S3_SECRET_ACCESS_KEY?.trim() || "";
  const forcePathStyle = process.env.MEDIA_S3_FORCE_PATH_STYLE === "true";
  const publicBaseUrl = (process.env.MEDIA_S3_PUBLIC_BASE_URL?.trim() || "").replace(/\/$/, "");
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey || !publicBaseUrl) {
    throw new Error("Incomplete S3-compatible storage configuration (endpoint, bucket, accessKeyId, secretAccessKey, publicBaseUrl required).");
  }
  return { endpoint, region, bucket, accessKeyId, secretAccessKey, forcePathStyle, publicBaseUrl };
}

export class S3CompatibleMediaAdapter implements MediaStorageAdapter {
  readonly provider = "S3_COMPATIBLE" as const;
  private readonly cfg: S3CompatibleConfig;
  private readonly client: S3Client;

  constructor(cfg: S3CompatibleConfig) {
    this.cfg = cfg;
    this.client = new S3Client({
      endpoint: cfg.endpoint,
      region: cfg.region,
      forcePathStyle: cfg.forcePathStyle,
      credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
    });
  }

  async put(input: MediaPutInput): Promise<MediaPutResult> {
    const maxBytes = Number(process.env.MEDIA_MAX_UPLOAD_BYTES || 5 * 1024 * 1024);
    const check = validateMediaUpload(input.buffer, input.mimeType, maxBytes);
    if (!check.ok) throw new Error(check.reason);

    const storageKey = safeStorageKey(check.ext);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.cfg.bucket,
        Key: storageKey,
        Body: input.buffer,
        ContentType: check.mimeType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
    return {
      provider: "S3_COMPATIBLE",
      storageKey,
      publicUrl: `${this.cfg.publicBaseUrl}/${storageKey}`,
      mimeType: check.mimeType,
      sizeBytes: input.buffer.length,
    };
  }

  async get(storageKey: string): Promise<{ buffer: Buffer; contentType?: string }> {
    const clean = sanitizeKeyPath(storageKey);
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.cfg.bucket, Key: clean }));
    if (!res.Body) throw new Error("Empty object body.");
    const bytes = await res.Body.transformToByteArray();
    return { buffer: Buffer.from(bytes), contentType: res.ContentType };
  }

  async delete(storageKey: string): Promise<void> {
    const clean = sanitizeKeyPath(storageKey);
    await this.client.send(new DeleteObjectCommand({ Bucket: this.cfg.bucket, Key: clean }));
  }
}

export function getMediaStorageAdapter(): MediaStorageAdapter {
  const provider = process.env.MEDIA_STORAGE_PROVIDER === "s3" ? "s3" : "local";
  if (provider === "s3") {
    return new S3CompatibleMediaAdapter(readS3ConfigFromEnv());
  }
  return new LocalFsMediaAdapter(process.env.MEDIA_LOCAL_DIR || "./data/uploads");
}
