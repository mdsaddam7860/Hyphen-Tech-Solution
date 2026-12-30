import { formatDateTime } from "@/lib/format-date";
import { requirePageAuth } from "@/server/auth/authorize";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogPage() {
  await requirePageAuth("audit:read");
  const logs = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });

  return (
    <div className="min-w-0 space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">Audit log</h1>
        <p className="text-sm text-[#4a5c68]">Append-only record protected by PostgreSQL triggers and least-privilege role revocation.</p>
      </div>

      <div className="space-y-2.5 md:hidden">
        {logs.length === 0 ? (
          <p className="rounded-md border border-[#d4dee3] bg-white px-4 py-6 text-center text-xs text-[#4a5c68]">No audit entries yet.</p>
        ) : logs.map((l) => (
          <div key={l.id} className="space-y-1 rounded-md border border-[#d4dee3] bg-white p-3 text-xs">
            <div className="flex flex-wrap justify-between gap-1">
              <span className="font-mono font-semibold text-[#00647d]">{l.action}</span>
              <span className="font-mono text-[10px] text-[#4a5c68]">{formatDateTime(l.createdAt)}</span>
            </div>
            <p className="break-all font-mono">{l.targetLabel || l.entityType}</p>
            <p className="text-[#4a5c68]">{l.actorNameSnapshot || l.actorEmailSnapshot || "System"} ({l.actorRole || "—"})</p>
          </div>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-md border border-[#d4dee3] bg-white md:block">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]">
              <th className="px-4 py-2">When</th>
              <th className="px-4 py-2">Actor</th>
              <th className="px-4 py-2">Role</th>
              <th className="px-4 py-2">Action</th>
              <th className="px-4 py-2">Target</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-[#4a5c68]">No audit entries yet.</td></tr> : logs.map((l) => (
              <tr key={l.id} className="border-b border-[#d4dee3] last:border-b-0">
                <td className="px-4 py-2 font-mono whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                <td className="px-4 py-2">{l.actorNameSnapshot || l.actorEmailSnapshot || "System"}</td>
                <td className="px-4 py-2 font-mono">{l.actorRole || "—"}</td>
                <td className="px-4 py-2 font-mono">{l.action}</td>
                <td className="px-4 py-2 break-all font-mono">{l.targetLabel || l.entityType}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
