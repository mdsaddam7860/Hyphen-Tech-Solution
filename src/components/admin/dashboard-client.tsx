"use client";

import { formatDateTime } from "@/lib/format-date";

import Link from "next/link";
import { useState } from "react";
import { adminFetch } from "./api-client";

type DashboardData = {
  kpis: { publishedPages: number; draftPages: number; inReviewPages: number; blogPublished: number; blogDraft: number; newLeadsCount: number; pendingApprovals: number };
  attention: { missingMetaCount: number; missingAltCount: number; failedHubspotCount: number; failedEmailCount: number };
  recentLeads: { id: string; referenceCode: string; name: string; country: string; service: string; status: string; hubspotSyncStatus: string; emailSyncStatus: string; createdAt: string }[];
  recentActivity: { id: string; action: string; entityType: string; targetLabel: string | null; actorNameSnapshot: string | null; actorRole: string | null; createdAt: string }[];
};

export function DashboardClient({ initial, canRetryLeads }: { initial: DashboardData; canRetryLeads: boolean }) {
  const [data, setData] = useState(initial);
  const [retrying, setRetrying] = useState<string | null>(null);

  async function retrySync(leadId: string, channel: "HUBSPOT_SYNC" | "RESEND_INTERNAL") {
    setRetrying(`${leadId}:${channel}`);
    await adminFetch(`/api/admin/leads/${leadId}/retry`, {
      method: "POST",
      body: JSON.stringify({ channel }),
    });
    const refreshed = await adminFetch<DashboardData>("/api/admin/dashboard");
    if (refreshed.ok) setData(refreshed.data);
    setRetrying(null);
  }

  const { kpis, attention } = data;
  const totalWorkflow = Math.max(kpis.publishedPages + kpis.draftPages + kpis.inReviewPages, 1);
  const alerts: string[] = [];
  if (attention.failedHubspotCount > 0) alerts.push(`${attention.failedHubspotCount} HubSpot sync failure(s)`);
  if (attention.failedEmailCount > 0) alerts.push(`${attention.failedEmailCount} email delivery failure(s)`);
  if (attention.missingMetaCount > 0) alerts.push(`${attention.missingMetaCount} page(s) missing a meta description`);
  if (attention.missingAltCount > 0) alerts.push(`${attention.missingAltCount} image(s) without alt text`);

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">Dashboard</h1>
          <p className="text-sm text-[#4a5c68]">Content publishing status, pending approvals, enquiries and sync health.</p>
        </div>
        <Link href="/admin/cms/pages" className="btn btn-primary !min-h-10 w-full !text-sm sm:w-auto">Manage pages</Link>
      </div>

      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
        {[
          ["Published entries", kpis.publishedPages],
          ["Draft entries", kpis.draftPages],
          ["Waiting for review", kpis.inReviewPages],
          ["Pending approvals", kpis.pendingApprovals],
          ["New enquiries", kpis.newLeadsCount],
        ].map(([label, val]) => (
          <div key={String(label)} className="rounded-md border border-[#d4dee3] bg-white p-4">
            <p className="text-xs font-medium text-[#4a5c68]">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-[#0b1b26]">{val}</p>
          </div>
        ))}
      </div>

      <section className="rounded-md border border-[#d4dee3] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#0b1b26]">Content workflow breakdown</h2>
          <span className="font-mono text-xs text-[#4a5c68]">{kpis.publishedPages + kpis.draftPages + kpis.inReviewPages} total entries</span>
        </div>
        <div className="flex h-3 w-full overflow-hidden rounded bg-[#eef2f4]" role="img" aria-label={`Published ${kpis.publishedPages}, In review ${kpis.inReviewPages}, Draft ${kpis.draftPages}`}>
          <div className="bg-[#0f6e4c]" style={{ width: `${(kpis.publishedPages / totalWorkflow) * 100}%` }} />
          <div className="bg-[#00647d]" style={{ width: `${(kpis.inReviewPages / totalWorkflow) * 100}%` }} />
          <div className="bg-[#6b7f8c]" style={{ width: `${(kpis.draftPages / totalWorkflow) * 100}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[#4a5c68]">
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#0f6e4c]" /> Published: <strong className="text-[#0b1b26]">{kpis.publishedPages}</strong></span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#00647d]" /> In review: <strong className="text-[#0b1b26]">{kpis.inReviewPages}</strong></span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#6b7f8c]" /> Draft: <strong className="text-[#0b1b26]">{kpis.draftPages}</strong></span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-6">
        <section className="min-w-0 rounded-md border border-[#d4dee3] bg-white lg:col-span-2">
          <div className="flex items-center justify-between border-b border-[#d4dee3] px-4 py-3">
            <h2 className="text-sm font-semibold text-[#0b1b26]">Recent enquiries</h2>
            <Link href="/admin/leads" className="text-xs font-medium">View all</Link>
          </div>

          <div className="divide-y divide-[#d4dee3] md:hidden">
            {data.recentLeads.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-[#4a5c68]">No enquiries recorded yet.</p>
            ) : (
              data.recentLeads.map((l) => (
                <div key={l.id} className="space-y-1.5 px-4 py-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-[#0b1b26]">{l.name}</span>
                    <span className="font-mono text-[11px] text-[#4a5c68]">{l.country}</span>
                  </div>
                  <p className="text-[#4a5c68]">{l.service}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px]">
                    <span>Email: {l.emailSyncStatus}</span>
                    <span>
                      HubSpot:{" "}
                      {(l.hubspotSyncStatus === "FAILED" || l.hubspotSyncStatus === "DEAD_LETTER") && canRetryLeads ? (
                        <button type="button" onClick={() => retrySync(l.id, "HUBSPOT_SYNC")} disabled={retrying === `${l.id}:HUBSPOT_SYNC`} className="cursor-pointer font-semibold text-[#a8231b] underline">
                          {retrying === `${l.id}:HUBSPOT_SYNC` ? "Retrying..." : "Failed, retry"}
                        </button>
                      ) : l.hubspotSyncStatus}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-xs font-semibold text-[#4a5c68]">
                  <th className="px-4 py-2">Name</th>
                  <th className="px-4 py-2">Country</th>
                  <th className="px-4 py-2">About</th>
                  <th className="px-4 py-2">Email</th>
                  <th className="px-4 py-2">HubSpot</th>
                </tr>
              </thead>
              <tbody>
                {data.recentLeads.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-xs text-[#4a5c68]">No enquiries recorded yet.</td></tr>
                ) : (
                  data.recentLeads.map((l) => (
                    <tr key={l.id} className="border-b border-[#d4dee3] last:border-b-0">
                      <td className="px-4 py-2.5 font-medium">{l.name}</td>
                      <td className="px-4 py-2.5">{l.country}</td>
                      <td className="px-4 py-2.5">{l.service}</td>
                      <td className="px-4 py-2.5 text-xs">{l.emailSyncStatus}</td>
                      <td className="px-4 py-2.5 text-xs">
                        {l.hubspotSyncStatus === "FAILED" || l.hubspotSyncStatus === "DEAD_LETTER" ? (
                          canRetryLeads ? (
                            <button type="button" onClick={() => retrySync(l.id, "HUBSPOT_SYNC")} disabled={retrying === `${l.id}:HUBSPOT_SYNC`} className="cursor-pointer font-semibold text-[#a8231b] underline">
                              {retrying === `${l.id}:HUBSPOT_SYNC` ? "Retrying..." : "Failed, retry"}
                            </button>
                          ) : <span className="text-[#a8231b]">{l.hubspotSyncStatus}</span>
                        ) : l.hubspotSyncStatus}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="min-w-0 rounded-md border border-[#d4dee3] bg-white">
          <div className="border-b border-[#d4dee3] px-4 py-3">
            <h2 className="text-sm font-semibold text-[#0b1b26]">Needs attention</h2>
          </div>
          <ul className="divide-y divide-[#d4dee3] text-sm">
            {alerts.length === 0 ? (
              <li className="px-4 py-4 text-xs text-[#0f6e4c]">All checks look clean.</li>
            ) : (
              alerts.map((a) => <li key={a} className="px-4 py-3 text-xs text-[#1b2b36]">{a}</li>)
            )}
          </ul>
          <div className="border-t border-[#d4dee3] px-4 py-3 text-xs text-[#4a5c68]">
            Blog: {kpis.blogPublished} published / {kpis.blogDraft} draft
          </div>
        </section>
      </div>

      <section className="min-w-0 rounded-md border border-[#d4dee3] bg-white">
        <div className="flex items-center justify-between border-b border-[#d4dee3] px-4 py-3">
          <h2 className="text-sm font-semibold text-[#0b1b26]">Recent publishing &amp; system activity</h2>
          <Link href="/admin/system/audit-log" className="text-xs font-medium">Audit log</Link>
        </div>

        <div className="divide-y divide-[#d4dee3] md:hidden">
          {data.recentActivity.length === 0 ? (
            <p className="px-4 py-5 text-center text-xs text-[#4a5c68]">No activity logged yet.</p>
          ) : (
            data.recentActivity.map((ev) => (
              <div key={ev.id} className="space-y-1 px-4 py-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-mono font-medium text-[#00647d]">{ev.action}</span>
                  <span className="font-mono text-[10px] text-[#4a5c68]">{formatDateTime(ev.createdAt)}</span>
                </div>
                <p className="break-all text-[#1b2b36]">{ev.targetLabel || ev.entityType}</p>
                <p className="text-[#4a5c68]">{ev.actorNameSnapshot || ev.actorRole || "System"}</p>
              </div>
            ))
          )}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#d4dee3] bg-[#f4f7f8] font-semibold text-[#4a5c68]">
                <th className="px-4 py-2">When</th>
                <th className="px-4 py-2">Who</th>
                <th className="px-4 py-2">Action</th>
                <th className="px-4 py-2">Item</th>
              </tr>
            </thead>
            <tbody>
              {data.recentActivity.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-5 text-center text-[#4a5c68]">No activity logged yet.</td></tr>
              ) : (
                data.recentActivity.map((ev) => (
                  <tr key={ev.id} className="border-b border-[#d4dee3] last:border-b-0">
                    <td className="px-4 py-2 font-mono whitespace-nowrap">{formatDateTime(ev.createdAt)}</td>
                    <td className="px-4 py-2">{ev.actorNameSnapshot || ev.actorRole || "System"}</td>
                    <td className="px-4 py-2 font-mono">{ev.action}</td>
                    <td className="px-4 py-2 break-all">{ev.targetLabel || ev.entityType}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
