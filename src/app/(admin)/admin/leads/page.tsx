import { LeadsClient } from "@/components/admin/leads-client";
import { requirePageAuth } from "@/server/auth/authorize";
import { hasPermission } from "@/server/auth/permissions";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminLeadsPage() {
  const session = await requirePageAuth("leads:read");
  const leads = await prisma.lead.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <LeadsClient
      canWrite={hasPermission(session.user.role, "leads:write")}
      canExport={hasPermission(session.user.role, "leads:export")}
      initial={leads.map((l) => ({
        id: l.id, referenceCode: l.referenceCode, name: l.name, email: l.email, company: l.company,
        country: l.country, service: l.service, systems: l.systems, message: l.message, phone: l.phone,
        sourcePage: l.sourcePage, status: l.status, emailSyncStatus: l.emailSyncStatus, hubspotSyncStatus: l.hubspotSyncStatus,
        consentAt: l.consentAt.toISOString(), consentTextVersion: l.consentTextVersion, createdAt: l.createdAt.toISOString(),
      }))}
    />
  );
}
