import { NextResponse } from "next/server";
import { clientIpFromRequest, writeAuditLog } from "@/server/audit/audit-log";
import { authErrorResponse, requireApiAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";

function csvCell(value: string): string {
  // Neutralize spreadsheet formula injection (=, +, -, @, \t, \r)
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  try {
    const session = await requireApiAuth(request, "leads:export");
    const leads = await prisma.lead.findMany({ orderBy: { createdAt: "desc" }, take: 5000 });
    const headers = ["Reference", "Received", "Name", "Email", "Company", "Country", "Service", "Systems", "Phone", "Status", "Email Sync", "HubSpot Sync", "Source Page", "UTM Source", "UTM Medium", "UTM Campaign", "Consent At", "Consent Version", "Message"];
    const rows = [
      headers.map(csvCell).join(","),
      ...leads.map((l) =>
        [
          l.referenceCode, l.createdAt.toISOString(), l.name, l.email, l.company, l.country,
          l.service, l.systems.join("; "), l.phone, l.status, l.emailSyncStatus, l.hubspotSyncStatus,
          l.sourcePage, l.utmSource, l.utmMedium, l.utmCampaign, l.consentAt.toISOString(),
          l.consentTextVersion, l.message,
        ]
          .map((c) => csvCell(String(c ?? "")))
          .join(","),
      ),
    ];

    await writeAuditLog({ actor: session.user, action: "lead.export_csv", entityType: "Lead", diff: { rowCount: leads.length }, ip: clientIpFromRequest(request) });

    return new NextResponse(rows.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="hyphen-enquiries.csv"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
