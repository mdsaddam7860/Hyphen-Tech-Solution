import "server-only";
import { z } from "zod";

const serverEnvSchema = z.object({
  SITE_ENV: z.string().default("development"),
  CONTENT_SOURCE: z.enum(["file", "db"]).default("file"),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("https://www.hyphentechsolution.com"),
  DATABASE_URL: z.string().optional(),
  APP_ENCRYPTION_KEY: z.string().optional(),
  APP_ENCRYPTION_KEYS_PREV: z.string().optional(),
  APP_ENCRYPTION_KEY_VERSION: z.coerce.number().int().positive().default(1),
  IP_HASH_SECRET: z.string().optional(),
  SESSION_COOKIE_SECURE: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  ENQUIRY_TO: z.string().optional(),
  ENQUIRY_FROM: z.string().optional(),
  RESEND_API_URL: z.string().optional(),
  ENQUIRY_FORM_ENABLED: z.string().optional(),
  ENQUIRY_FORM_TEST: z.string().optional(),
  LEAD_SINK: z.string().optional(),
  PREVIEW_HELD: z.string().optional(),
  APPROVAL_SCENARIO: z.string().optional(),
  HUBSPOT_PRIVATE_APP_TOKEN: z.string().optional(),
  HUBSPOT_API_BASE_URL: z.string().url().default("https://api.hubapi.com"),
  TWENTY_BASE_URL: z.string().url().default("http://localhost:3001"),
  TWENTY_API_KEY: z.string().optional(),
  TWENTY_ENABLED: z.string().default("false"),
  TWENTY_OPPORTUNITY_STAGE: z.string().default("NEW"),
  OUTBOX_WORKER_TOKEN: z.string().optional(),
  OUTBOX_WORKER_MAX_BATCH: z.coerce.number().int().min(1).max(100).default(20),
  MEDIA_STORAGE_PROVIDER: z.enum(["local", "s3"]).default("local"),
  MEDIA_LOCAL_DIR: z.string().default("./data/uploads"),
  MEDIA_MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
  MEDIA_S3_ENDPOINT: z.string().optional(),
  MEDIA_S3_REGION: z.string().default("auto"),
  MEDIA_S3_BUCKET: z.string().optional(),
  MEDIA_S3_ACCESS_KEY_ID: z.string().optional(),
  MEDIA_S3_SECRET_ACCESS_KEY: z.string().optional(),
  MEDIA_S3_FORCE_PATH_STYLE: z.string().optional(),
  MEDIA_S3_PUBLIC_BASE_URL: z.string().optional(),
  GA4_MEASUREMENT_ID: z.string().optional(),
  GTM_CONTAINER_ID: z.string().optional(),
  META_PIXEL_ID: z.string().optional(),
  META_CAPI_ACCESS_TOKEN: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function getServerEnv(): ServerEnv {
  return serverEnvSchema.parse(process.env);
}

export function isProductionSite(): boolean {
  return process.env.SITE_ENV === "production";
}

export function getSiteBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://www.hyphentechsolution.com").replace(/\/$/, "");
}

export function shouldUseSecureCookies(): boolean {
  if (isProductionSite()) return true;
  return process.env.SESSION_COOKIE_SECURE !== "false";
}
