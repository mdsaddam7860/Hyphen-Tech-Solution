import { IntegrationsClient } from "@/components/admin/integrations-client";
import { requirePageAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { getTwentyRuntimeConfig } from "@/server/leads/twenty-crm";

export const dynamic = "force-dynamic";

export default async function AdminIntegrationsPage() {
  const [session, twentyCfg] = await Promise.all([
    requirePageAuth("settings:read"),
    getTwentyRuntimeConfig(),
  ]);
  return (
    <IntegrationsClient
      canManageSecrets={hasPermission(session.user.role, "settings:write_secrets")}
      envStatus={{
        siteEnv: process.env.SITE_ENV || "development",
        contentSource: process.env.CONTENT_SOURCE || "file",
        enquiryFormEnabled: process.env.ENQUIRY_FORM_ENABLED === "1",
        resendConfigured: Boolean(process.env.RESEND_API_KEY && process.env.ENQUIRY_TO && process.env.ENQUIRY_FROM),
        twentyEnabled: twentyCfg.enabled,
        twentyConfigured: Boolean(twentyCfg.apiKey && twentyCfg.baseUrl),
        twentyBaseUrl: twentyCfg.baseUrl,
        mediaProvider: process.env.MEDIA_STORAGE_PROVIDER || "local",
        s3Configured: Boolean(process.env.MEDIA_S3_ENDPOINT && process.env.MEDIA_S3_BUCKET && process.env.MEDIA_S3_ACCESS_KEY_ID && process.env.MEDIA_S3_SECRET_ACCESS_KEY),
      }}
    />
  );
}
