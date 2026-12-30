import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { revalidatePublicSite } from "@/server/content/revalidate";
import { prisma } from "@/server/db/prisma";
import { encryptSecret } from "@/server/security/crypto";
import { secretSettingUpdateSchema, siteSettingUpdateSchema } from "@/server/validation/schemas";

export async function GET(request: Request) {
  try {
    const session = await requireApiAuth(request, "settings:read");
    const rows = await prisma.siteSetting.findMany({ orderBy: { key: "asc" } });
    // NEVER return encryptedValue or decrypted secret values to browser!
    const settings = rows.map((r) => ({
      key: r.key,
      valueJson: r.isSecret ? null : r.valueJson,
      isSecret: r.isSecret,
      configured: r.isSecret ? Boolean(r.encryptedValue) : r.valueJson !== null,
      keyVersion: r.isSecret ? r.keyVersion : null,
      description: r.description,
      updatedAt: r.updatedAt,
    }));
    return NextResponse.json({
      settings,
      canWriteSecrets: hasPermission(session.user.role, "settings:write_secrets"),
      envStatus: {
        siteEnv: process.env.SITE_ENV || "development",
        contentSource: process.env.CONTENT_SOURCE || "file",
        enquiryFormEnabled: process.env.ENQUIRY_FORM_ENABLED === "1",
        resendConfigured: Boolean(process.env.RESEND_API_KEY && process.env.ENQUIRY_TO && process.env.ENQUIRY_FROM),
        mediaProvider: process.env.MEDIA_STORAGE_PROVIDER || "local",
        s3Configured: Boolean(process.env.MEDIA_S3_ENDPOINT && process.env.MEDIA_S3_BUCKET && process.env.MEDIA_S3_ACCESS_KEY_ID && process.env.MEDIA_S3_SECRET_ACCESS_KEY),
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireApiAuth(request, null, { requireCsrf: true });
    const raw = (await request.json().catch(() => ({}))) as { isSecret?: boolean };

    if (raw.isSecret) {
      // Integration secrets are strictly SUPER_ADMIN only!
      if (!hasPermission(session.user.role, "settings:write_secrets")) {
        return NextResponse.json({ error: "Only Super Admin can change integration secrets." }, { status: 403 });
      }
      const parsed = secretSettingUpdateSchema.safeParse(raw);
      if (!parsed.success) return NextResponse.json({ error: "Invalid secret key or value." }, { status: 400 });
      const { payload, keyVersion } = encryptSecret(parsed.data.value);
      await prisma.siteSetting.upsert({
        where: { key: parsed.data.key },
        create: {
          key: parsed.data.key,
          valueJson: Prisma.DbNull,
          encryptedValue: payload,
          keyVersion,
          isSecret: true,
          description: parsed.data.description ?? null,
          updatedById: session.user.id,
        },
        update: {
          valueJson: Prisma.DbNull,
          encryptedValue: payload,
          keyVersion,
          isSecret: true,
          ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
          updatedById: session.user.id,
        },
      });
      await writeAuditLog({ actor: session.user, action: "settings.secret_updated", entityType: "SiteSetting", entityId: parsed.data.key, targetLabel: parsed.data.key, diff: { keyVersion }, ip: clientIpFromRequest(request) });
      return NextResponse.json({ ok: true, key: parsed.data.key, configured: true });
    }

    if (!hasPermission(session.user.role, "settings:write_site")) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    const keyStr = typeof (raw as { key?: unknown }).key === "string" ? (raw as { key: string }).key : "";
    if (keyStr === "analytics.ga4_measurement_id") {
      if (typeof (raw as { valueJson?: unknown }).valueJson !== "string" || !/^(|G-[A-Z0-9]{4,20})$/i.test((raw as { valueJson: string }).valueJson.trim())) {
        return NextResponse.json({ error: "GA4 Measurement ID must be empty or G-XXXXXXXXXX." }, { status: 400 });
      }
    }
    if (keyStr === "analytics.meta_pixel_id") {
      if (typeof (raw as { valueJson?: unknown }).valueJson !== "string" || !/^(|\d{5,20})$/.test((raw as { valueJson: string }).valueJson.trim())) {
        return NextResponse.json({ error: "Meta Pixel ID must be empty or numeric." }, { status: 400 });
      }
    }
    if (keyStr === "analytics.analytics_enabled" || keyStr === "analytics.marketing_enabled") {
      if (typeof (raw as { valueJson?: unknown }).valueJson !== "boolean") {
        return NextResponse.json({ error: "Tracking enable toggle must be a boolean." }, { status: 400 });
      }
    }
    const parsed = siteSettingUpdateSchema.safeParse(raw);
    if (!parsed.success || parsed.data.key.startsWith("secret.")) {
      return NextResponse.json({ error: "Invalid site setting key." }, { status: 400 });
    }

    const updated = await prisma.siteSetting.upsert({
      where: { key: parsed.data.key },
      create: {
        key: parsed.data.key,
        valueJson: parsed.data.valueJson as Prisma.InputJsonValue,
        encryptedValue: null,
        isSecret: false,
        description: parsed.data.description ?? null,
        updatedById: session.user.id,
      },
      update: {
        valueJson: parsed.data.valueJson as Prisma.InputJsonValue,
        encryptedValue: null,
        isSecret: false,
        ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
        updatedById: session.user.id,
      },
    });
    revalidatePublicSite();
    await writeAuditLog({ actor: session.user, action: "settings.site_updated", entityType: "SiteSetting", entityId: updated.key, targetLabel: updated.key, ip: clientIpFromRequest(request) });
    return NextResponse.json({ ok: true, setting: { key: updated.key, valueJson: updated.valueJson, updatedAt: updated.updatedAt } });
  } catch (err) {
    return authErrorResponse(err);
  }
}
