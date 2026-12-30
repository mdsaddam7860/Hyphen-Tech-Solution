"use client";

import { formatDate, formatDateTime } from "@/lib/format-date";

import { useState } from "react";
import { adminFetch } from "./api-client";

type LeadSummary = {
  id: string; referenceCode: string; name: string; email: string; company: string; country: string;
  service: string; systems: string[]; message: string; phone: string; sourcePage: string;
  status: string; emailSyncStatus: string; hubspotSyncStatus: string; consentAt: string; consentTextVersion: string;
  createdAt: string;
};

type LeadDetail = LeadSummary & {
  notes: { id: string; body: string; createdAt: string; author: { name: string } | null }[];
  deliveryAttempts: { id: string; channel: string; attemptNumber: number; triggeredBy: string; succeeded: boolean; httpStatus: number | null; errorSummary: string | null; createdAt: string }[];
};

export function LeadsClient({ initial, canWrite, canExport }: { initial: LeadSummary[]; canWrite: boolean; canExport: boolean }) {
  const [leads, setLeads] = useState(initial);
  const [selected, setSelected] = useState<LeadDetail | null>(null);
  const [noteBody, setNoteBody] = useState("");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [hubspotFilter, setHubspotFilter] = useState("");
  const [msg, setMsg] = useState("");
  const [exporting, setExporting] = useState(false);

  async function exportCsv() {
    setExporting(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/leads/export", { credentials: "same-origin" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setMsg(data.error || "Could not export CSV.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "hyphen-enquiries.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setMsg("Could not export CSV.");
    } finally {
      setExporting(false);
    }
  }

  async function applyFilters(nextQ = q, nextStatus = statusFilter, nextHs = hubspotFilter) {
    const params = new URLSearchParams();
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextStatus) params.set("status", nextStatus);
    if (nextHs) params.set("hubspot", nextHs);
    const qs = params.toString();
    const list = await adminFetch<{ leads: LeadSummary[] }>(`/api/admin/leads${qs ? `?${qs}` : ""}`);
    if (list.ok) setLeads(list.data.leads);
  }

  async function openLead(id: string) {
    const r = await adminFetch<{ lead: LeadDetail }>(`/api/admin/leads/${id}`);
    if (r.ok) setSelected(r.data.lead);
  }

  async function retry(id: string, channel: "RESEND_INTERNAL" | "TWENTY_CRM_SYNC") {
    const r = await adminFetch<{ result: { status: string; locked?: boolean; alreadySucceeded?: boolean } }>(`/api/admin/leads/${id}/retry`, {
      method: "POST",
      body: JSON.stringify({ channel }),
    });
    if (r.ok) {
      setMsg(`${channel} retry -> ${r.data.result.status}`);
      await openLead(id);
      await applyFilters();
    }
  }

  async function updateStatus(id: string, status: string) {
    const r = await adminFetch(`/api/admin/leads/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    if (r.ok) {
      setLeads(leads.map((l) => (l.id === id ? { ...l, status } : l)));
      if (selected?.id === id) setSelected({ ...selected, status });
    }
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !noteBody.trim()) return;
    const r = await adminFetch(`/api/admin/leads/${selected.id}/notes`, { method: "POST", body: JSON.stringify({ body: noteBody }) });
    if (r.ok) { setNoteBody(""); await openLead(selected.id); }
  }

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">Enquiries &amp; CRM</h1>
          <p className="text-sm text-[#4a5c68]">Durable lead storage with Resend email &amp; Twenty CRM outbox retry history.</p>
        </div>
        {canExport ? <button type="button" onClick={exportCsv} disabled={exporting} className="btn btn-secondary !min-h-10 w-full !text-sm disabled:opacity-50 sm:w-auto">{exporting ? "Exporting..." : "Export CSV"}</button> : null}
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); void applyFilters(); }}
        className="grid grid-cols-1 gap-2.5 rounded-md border border-[#d4dee3] bg-white p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
      >
        <input placeholder="Search name, email, company or ref..." aria-label="Search leads" className="input !min-h-9 !text-xs" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Filter by lead status" className="input !min-h-9 !text-xs" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); void applyFilters(q, e.target.value, hubspotFilter); }}>
          <option value="">All statuses</option>
          {["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "WON", "LOST", "SPAM"].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Filter by Twenty CRM sync status" className="input !min-h-9 !text-xs" value={hubspotFilter} onChange={(e) => { setHubspotFilter(e.target.value); void applyFilters(q, statusFilter, e.target.value); }}>
          <option value="">All Twenty CRM states</option>
          {["PENDING", "SUCCEEDED", "FAILED", "DEAD_LETTER", "SKIPPED"].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button type="submit" className="btn btn-primary !min-h-9 !px-4 !text-xs">Filter</button>
      </form>

      {msg ? <p className="rounded border border-[#00647d] bg-[#eef7f9] px-3 py-2 text-xs text-[#00647d]">{msg}</p> : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 xl:gap-6">
        <div className="min-w-0 xl:col-span-2">
          <div className="space-y-2.5 md:hidden">
            {leads.length === 0 ? (
              <p className="rounded-md border border-[#d4dee3] bg-white px-4 py-8 text-center text-xs text-[#4a5c68]">No enquiries stored yet.</p>
            ) : (
              leads.map((l) => (
                <button
                  type="button"
                  key={l.id}
                  onClick={() => openLead(l.id)}
                  className={`block w-full cursor-pointer rounded-md border p-3.5 text-left text-xs ${
                    selected?.id === l.id ? "border-[#00647d] bg-[#eef7f9]" : "border-[#d4dee3] bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-[#0b1b26]">{l.name}</span>
                    <span className="font-mono text-[10px] text-[#4a5c68]">{formatDate(l.createdAt)}</span>
                  </div>
                  <p className="font-mono text-[10px] text-[#4a5c68]">{l.referenceCode} · {l.service}</p>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px]">
                    <span>Status: <strong>{l.status}</strong></span>
                    <span>Email: {l.emailSyncStatus}</span>
                    <span>Twenty CRM: {l.hubspotSyncStatus}</span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="hidden overflow-x-auto rounded-md border border-[#d4dee3] bg-white md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]">
                  <th className="px-3 py-2">Received</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Service</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Twenty CRM</th>
                </tr>
              </thead>
              <tbody>
                {leads.length === 0 ? <tr><td colSpan={6} className="px-4 py-8 text-center text-[#4a5c68]">No enquiries stored yet.</td></tr> : leads.map((l) => (
                  <tr key={l.id} onClick={() => openLead(l.id)} className={`cursor-pointer border-b border-[#d4dee3] last:border-b-0 ${selected?.id === l.id ? "bg-[#eef7f9]" : "hover:bg-[#f9fbfc]"}`}>
                    <td className="px-3 py-2 font-mono">{formatDate(l.createdAt)}</td>
                    <td className="px-3 py-2 font-medium">{l.name}<br /><span className="font-mono text-[10px] text-[#4a5c68]">{l.referenceCode}</span></td>
                    <td className="px-3 py-2">{l.service}</td>
                    <td className="px-3 py-2 font-mono">{l.status}</td>
                    <td className="px-3 py-2 font-mono">{l.emailSyncStatus}</td>
                    <td className="px-3 py-2 font-mono">{l.hubspotSyncStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="min-w-0 self-start rounded-md border border-[#d4dee3] bg-white p-4 text-xs xl:sticky xl:top-16">
          {!selected ? <p className="text-[#4a5c68]">Select an enquiry to view details, consent record, notes and delivery retries.</p> : (
            <div className="space-y-4">
              <div>
                <h2 className="break-words text-base font-semibold text-[#0b1b26]">{selected.name}</h2>
                <p className="break-all font-mono text-[#00647d]">{selected.email}</p>
                <p className="mt-1">Company: {selected.company} · {selected.country}</p>
                {selected.phone ? <p>Phone: {selected.phone}</p> : null}
                <p className="mt-1 break-all text-[#4a5c68]">Landing: {selected.sourcePage || "/contact"}</p>
                <p className="text-[#4a5c68]">Consent: {formatDateTime(selected.consentAt)} (v{selected.consentTextVersion})</p>
              </div>
              <p className="break-words rounded border border-[#d4dee3] bg-[#f4f7f8] p-2.5 whitespace-pre-wrap">&ldquo;{selected.message}&rdquo;</p>
              {canWrite ? (
                <div className="space-y-2">
                  <select className="input !min-h-9 !text-xs" value={selected.status} onChange={(e) => updateStatus(selected.id, e.target.value)}>
                    {["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "WON", "LOST", "SPAM"].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => retry(selected.id, "RESEND_INTERNAL")} className="btn btn-secondary !min-h-9 flex-1 !px-2 !text-xs">Retry Email</button>
                    <button type="button" onClick={() => retry(selected.id, "TWENTY_CRM_SYNC")} className="btn btn-secondary !min-h-9 flex-1 !px-2 !text-xs">Retry Twenty CRM</button>
                  </div>
                </div>
              ) : null}
              <div>
                <h3 className="font-semibold">Delivery attempts</h3>
                <ul className="mt-1 space-y-1 break-all font-mono text-[11px]">
                  {selected.deliveryAttempts.map((a) => (
                    <li key={a.id}>{a.channel} #{a.attemptNumber} ({a.triggeredBy}): {a.succeeded ? "OK" : a.errorSummary || "FAIL"} {a.httpStatus ? `[${a.httpStatus}]` : ""}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-semibold">Notes</h3>
                <ul className="mt-1 space-y-1">{selected.notes.map((n) => <li key={n.id} className="rounded border border-[#d4dee3] p-2"><p className="break-words">{n.body}</p><p className="text-[10px] text-[#4a5c68]">{n.author?.name || "System"} · {formatDateTime(n.createdAt)}</p></li>)}</ul>
                {canWrite ? (
                  <form onSubmit={addNote} className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <input placeholder="Add follow-up note" className="input !min-h-9 flex-1 !text-xs" value={noteBody} onChange={(e) => setNoteBody(e.target.value)} />
                    <button type="submit" className="btn btn-primary !min-h-9 !px-3 !text-xs">Add</button>
                  </form>
                ) : null}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
