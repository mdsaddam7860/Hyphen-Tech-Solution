import { SettingsClient } from "@/components/admin/settings-client";
import { getPublicAnalyticsConfig } from "@/server/analytics/config";
import { requirePageAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const [session, rows, analyticsConfig] = await Promise.all([
    requirePageAuth("settings:read"),
    prisma.siteSetting.findMany({ orderBy: { key: "asc" } }),
    getPublicAnalyticsConfig(),
  ]);
  return (
    <SettingsClient
      canWriteSite={hasPermission(session.user.role, "settings:write_site")}
      analyticsConfig={analyticsConfig}
      initial={rows.map((r) => ({
        key: r.key,
        valueJson: r.isSecret ? null : r.valueJson,
        isSecret: r.isSecret,
        configured: r.isSecret ? Boolean(r.encryptedValue) : r.valueJson !== null,
        description: r.description,
      }))}
    />
  );
}
