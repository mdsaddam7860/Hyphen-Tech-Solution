"use client";

import { formatDateTime } from "@/lib/format-date";

import { useState } from "react";
import { adminFetch } from "./api-client";

type ApprovalFields = {
  publish: string;
  publicStatus: string | null;
  delivery: string | null;
  evidence: string | null;
  wordingApproved: boolean;
  finalApproval: boolean;
  decisionSource: string;
};

type ServiceRow = { id: string; title: string; categoryId: string; pageSlug: string; updatedById: string | null; approval: ApprovalFields | null };
type PlatformRow = { id: string; name: string; updatedById: string | null; approval: (ApprovalFields & { canDeliver: boolean; acceptingProjects: boolean; claim: string | null }) | null };
type ErpSectorRow = { id: string; name: string; modules: { id: string; title: string; approval: ApprovalFields | null }[] };
type ClaimRow = { key: string; label: string; description: string; isConfirmed: boolean; evidenceNote: string | null; decisionSource: string };
type HistoryRow = { id: string; targetType: string; targetKey: string; reason: string | null; actorNameSnapshot: string | null; createdAt: string };

export function ApprovalsClient({
  services,
  platforms,
  erpSectors = [],
  claims,
  history,
}: {
  services: ServiceRow[];
  platforms: PlatformRow[];
  erpSectors?: ErpSectorRow[];
  claims: ClaimRow[];
  history: HistoryRow[];
}) {
  const [svcList, setSvcList] = useState(services);
  const [platList, setPlatList] = useState(platforms);
  const [erpList, setErpList] = useState(erpSectors);
  const [claimList, setClaimList] = useState(claims);
  const [histList, setHistList] = useState(history);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function refresh() {
    const r = await adminFetch<{ services: ServiceRow[]; platforms: PlatformRow[]; erpSectors: ErpSectorRow[]; claims: ClaimRow[]; history: HistoryRow[] }>("/api/admin/approvals");
    if (r.ok) {
      setSvcList(r.data.services);
      setPlatList(r.data.platforms);
      setErpList(r.data.erpSectors ?? []);
      setClaimList(r.data.claims);
      setHistList(r.data.history);
    }
  }

  async function toggleClaim(c: ClaimRow) {
    setErr(""); setMsg("");
    const res = await adminFetch(`/api/admin/approvals/claims/${c.key}`, {
      method: "PATCH",
      body: JSON.stringify({
        isConfirmed: !c.isConfirmed,
        evidenceNote: c.evidenceNote || "Owner decision recorded in Admin Console",
        reason: !c.isConfirmed ? "Owner confirmed claim" : "Owner reverted claim to unconfirmed",
      }),
    });
    if (res.ok) { setMsg(`Updated claim ${c.key}.`); await refresh(); }
    else setErr(res.error || "Update failed.");
  }

  async function serviceDecision(s: ServiceRow, publish: "YES" | "NO" | "PENDING") {
    setErr(""); setMsg("");
    const res = await adminFetch(`/api/admin/approvals/services/${s.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        publish,
        publicStatus: publish === "YES" ? (s.approval?.publicStatus ?? "OFFERED") : s.approval?.publicStatus ?? null,
        delivery: publish === "YES" ? (s.approval?.delivery ?? "IN_HOUSE") : s.approval?.delivery ?? null,
        evidence: publish === "YES" ? (s.approval?.evidence ?? "Owner decision via Admin Console") : s.approval?.evidence ?? null,
        wordingApproved: publish === "YES",
        finalApproval: publish === "YES",
        reason: `Approval set to ${publish} via Admin Console`,
      }),
    });
    if (res.ok) { setMsg(`Saved approval for ${s.id}.`); await refresh(); }
    else setErr(res.error || "Failed.");
  }

  async function platformDecision(p: PlatformRow, publish: "YES" | "NO" | "PENDING") {
    setErr(""); setMsg("");
    const res = await adminFetch(`/api/admin/approvals/platforms/${p.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        publish,
        publicStatus: publish === "YES" ? (p.approval?.publicStatus ?? "OFFERED") : p.approval?.publicStatus ?? null,
        delivery: publish === "YES" ? (p.approval?.delivery ?? "IN_HOUSE") : p.approval?.delivery ?? null,
        evidence: publish === "YES" ? (p.approval?.evidence ?? "Owner decision via Admin Console") : p.approval?.evidence ?? null,
        wordingApproved: publish === "YES",
        finalApproval: publish === "YES",
        canDeliver: publish === "YES",
        acceptingProjects: publish === "YES",
        claim: publish === "YES" ? (p.approval?.claim ?? "CAN_IMPLEMENT") : p.approval?.claim ?? null,
        reason: `Platform approval set to ${publish} via Admin Console`,
      }),
    });
    if (res.ok) { setMsg(`Saved platform approval for ${p.id}.`); await refresh(); }
    else setErr(res.error || "Failed.");
  }

  async function erpDecision(moduleId: string, current: ApprovalFields | null, publish: "YES" | "NO" | "PENDING") {
    setErr(""); setMsg("");
    const res = await adminFetch(`/api/admin/approvals/erp-modules/${moduleId}`, {
      method: "PATCH",
      body: JSON.stringify({
        publish,
        publicStatus: publish === "YES" ? (current?.publicStatus ?? "OFFERED") : current?.publicStatus ?? null,
        delivery: publish === "YES" ? (current?.delivery ?? "IN_HOUSE") : current?.delivery ?? null,
        evidence: publish === "YES" ? (current?.evidence ?? "Owner decision via Admin Console") : current?.evidence ?? null,
        wordingApproved: publish === "YES",
        finalApproval: publish === "YES",
        reason: `ERP module approval set to ${publish} via Admin Console`,
      }),
    });
    if (res.ok) { setMsg(`Saved ERP module approval for ${moduleId}.`); await refresh(); }
    else setErr(res.error || "Failed.");
  }

  const allErpModules = erpList.flatMap((sec) => sec.modules.map((m) => ({ ...m, sectorName: sec.name })));

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">Business Approvals &amp; Governance</h1>
        <p className="text-sm text-[#4a5c68]">Internal-only surface. Delivery models, evidence notes, and approval history never appear in public site output.</p>
      </div>
      {msg ? <p className="rounded border border-[#0f6e4c] bg-[#f1faf6] px-3 py-2 text-xs text-[#0f6e4c]">{msg}</p> : null}
      {err ? <p role="alert" className="rounded border border-[#a8231b] bg-[#fdf3f2] px-3 py-2 text-xs text-[#a8231b]">{err}</p> : null}

      <section className="rounded-md border border-[#d4dee3] bg-white">
        <div className="border-b border-[#d4dee3] px-4 py-3"><h2 className="text-sm font-semibold">Claim Gates ({claimList.length})</h2></div>
        <div className="divide-y divide-[#d4dee3] md:hidden">
          {claimList.map((c) => (
            <div key={c.key} className="space-y-1.5 p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-[#0b1b26]">{c.key}</span>
                <span className={`font-semibold ${c.isConfirmed ? "text-[#0f6e4c]" : "text-[#4a5c68]"}`}>{c.isConfirmed ? "CONFIRMED" : "UNCONFIRMED"}</span>
              </div>
              <p className="text-[#4a5c68]">{c.description}</p>
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-[10px] text-[#4a5c68]">{c.decisionSource}</span>
                <button type="button" onClick={() => toggleClaim(c)} className="cursor-pointer rounded border border-[#00647d] px-2.5 py-1 text-xs font-medium text-[#00647d]">{c.isConfirmed ? "Revoke" : "Confirm"}</button>
              </div>
            </div>
          ))}
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-xs">
            <thead><tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]"><th className="px-4 py-2">Key</th><th className="px-4 py-2">Description</th><th className="px-4 py-2">Source</th><th className="px-4 py-2">Confirmed</th><th className="px-4 py-2">Action</th></tr></thead>
            <tbody>
              {claimList.map((c) => (
                <tr key={c.key} className="border-b border-[#d4dee3] last:border-b-0">
                  <td className="px-4 py-2.5 font-mono">{c.key}</td>
                  <td className="px-4 py-2.5">{c.description}</td>
                  <td className="px-4 py-2.5 font-mono">{c.decisionSource}</td>
                  <td className="px-4 py-2.5 font-semibold">{c.isConfirmed ? "YES" : "NO"}</td>
                  <td className="px-4 py-2.5"><button type="button" onClick={() => toggleClaim(c)} className="cursor-pointer font-semibold text-[#00647d] underline">{c.isConfirmed ? "Revoke" : "Confirm"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-md border border-[#d4dee3] bg-white">
        <div className="border-b border-[#d4dee3] px-4 py-3"><h2 className="text-sm font-semibold">Service Approvals ({svcList.length})</h2></div>
        <div className="divide-y divide-[#d4dee3] md:hidden">
          {svcList.map((s) => (
            <div key={s.id} className="space-y-1.5 p-4 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="break-all font-mono font-semibold">{s.id}{s.updatedById ? " *" : ""}</span>
                <span className="shrink-0 font-semibold">{s.approval?.publish ?? "PENDING"}</span>
              </div>
              <p className="font-mono text-[11px] text-[#4a5c68]">{s.approval?.publicStatus ?? "—"} · {s.approval?.delivery ?? "—"} · {s.approval?.decisionSource ?? "—"}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" onClick={() => serviceDecision(s, "YES")} className="cursor-pointer rounded border border-[#0f6e4c] px-2.5 py-1 text-[#0f6e4c]">Approve</button>
                <button type="button" onClick={() => serviceDecision(s, "PENDING")} className="cursor-pointer rounded border border-[#6b7f8c] px-2.5 py-1 text-[#4a5c68]">Pending</button>
                <button type="button" onClick={() => serviceDecision(s, "NO")} className="cursor-pointer rounded border border-[#a8231b] px-2.5 py-1 text-[#a8231b]">Hold</button>
              </div>
            </div>
          ))}
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-xs">
            <thead><tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]"><th className="px-4 py-2">Service Key</th><th className="px-4 py-2">Publish</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Delivery (Internal)</th><th className="px-4 py-2">Source</th><th className="px-4 py-2">Actions</th></tr></thead>
            <tbody>
              {svcList.map((s) => (
                <tr key={s.id} className="border-b border-[#d4dee3] last:border-b-0">
                  <td className="px-4 py-2 font-mono">{s.id}{s.updatedById ? " *" : ""}</td>
                  <td className="px-4 py-2 font-semibold">{s.approval?.publish ?? "PENDING"}</td>
                  <td className="px-4 py-2 font-mono">{s.approval?.publicStatus ?? "—"}</td>
                  <td className="px-4 py-2 font-mono">{s.approval?.delivery ?? "—"}</td>
                  <td className="px-4 py-2 font-mono">{s.approval?.decisionSource ?? "—"}</td>
                  <td className="space-x-2 whitespace-nowrap px-4 py-2">
                    <button type="button" onClick={() => serviceDecision(s, "YES")} className="cursor-pointer text-[#0f6e4c] underline">Approve</button>
                    <button type="button" onClick={() => serviceDecision(s, "PENDING")} className="cursor-pointer text-[#4a5c68] underline">Pending</button>
                    <button type="button" onClick={() => serviceDecision(s, "NO")} className="cursor-pointer text-[#a8231b] underline">Hold</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-md border border-[#d4dee3] bg-white">
        <div className="border-b border-[#d4dee3] px-4 py-3"><h2 className="text-sm font-semibold">Platform Approvals ({platList.length})</h2></div>
        <div className="divide-y divide-[#d4dee3] md:hidden">
          {platList.map((p) => (
            <div key={p.id} className="space-y-1.5 p-4 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="font-semibold">{p.name} ({p.id})</span>
                <span className="font-semibold">{p.approval?.publish ?? "PENDING"}</span>
              </div>
              <p className="font-mono text-[11px] text-[#4a5c68]">{p.approval?.claim ?? "—"} · {p.approval?.delivery ?? "—"}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" onClick={() => platformDecision(p, "YES")} className="cursor-pointer rounded border border-[#0f6e4c] px-2.5 py-1 text-[#0f6e4c]">Approve</button>
                <button type="button" onClick={() => platformDecision(p, "PENDING")} className="cursor-pointer rounded border border-[#6b7f8c] px-2.5 py-1 text-[#4a5c68]">Pending</button>
                <button type="button" onClick={() => platformDecision(p, "NO")} className="cursor-pointer rounded border border-[#a8231b] px-2.5 py-1 text-[#a8231b]">Hold</button>
              </div>
            </div>
          ))}
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-xs">
            <thead><tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]"><th className="px-4 py-2">Platform</th><th className="px-4 py-2">Publish</th><th className="px-4 py-2">Claim</th><th className="px-4 py-2">Delivery (Internal)</th><th className="px-4 py-2">Source</th><th className="px-4 py-2">Actions</th></tr></thead>
            <tbody>
              {platList.map((p) => (
                <tr key={p.id} className="border-b border-[#d4dee3] last:border-b-0">
                  <td className="px-4 py-2 font-medium">{p.name} ({p.id})</td>
                  <td className="px-4 py-2 font-semibold">{p.approval?.publish ?? "PENDING"}</td>
                  <td className="px-4 py-2 font-mono">{p.approval?.claim ?? "—"}</td>
                  <td className="px-4 py-2 font-mono">{p.approval?.delivery ?? "—"}</td>
                  <td className="px-4 py-2 font-mono">{p.approval?.decisionSource ?? "—"}</td>
                  <td className="space-x-2 whitespace-nowrap px-4 py-2">
                    <button type="button" onClick={() => platformDecision(p, "YES")} className="cursor-pointer text-[#0f6e4c] underline">Approve</button>
                    <button type="button" onClick={() => platformDecision(p, "PENDING")} className="cursor-pointer text-[#4a5c68] underline">Pending</button>
                    <button type="button" onClick={() => platformDecision(p, "NO")} className="cursor-pointer text-[#a8231b] underline">Hold</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {allErpModules.length > 0 ? (
        <section className="rounded-md border border-[#d4dee3] bg-white">
          <div className="border-b border-[#d4dee3] px-4 py-3"><h2 className="text-sm font-semibold">ERP Module Approvals ({allErpModules.length})</h2></div>
          <div className="divide-y divide-[#d4dee3] md:hidden">
            {allErpModules.map((m) => (
              <div key={m.id} className="space-y-1.5 p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium">{m.title} <span className="font-mono text-[#4a5c68]">({m.id})</span></span>
                  <span className="font-semibold">{m.approval?.publish ?? "PENDING"}</span>
                </div>
                <p className="text-[#4a5c68]">{m.sectorName}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" onClick={() => erpDecision(m.id, m.approval, "YES")} className="cursor-pointer rounded border border-[#0f6e4c] px-2.5 py-1 text-[#0f6e4c]">Approve</button>
                  <button type="button" onClick={() => erpDecision(m.id, m.approval, "PENDING")} className="cursor-pointer rounded border border-[#6b7f8c] px-2.5 py-1 text-[#4a5c68]">Pending</button>
                  <button type="button" onClick={() => erpDecision(m.id, m.approval, "NO")} className="cursor-pointer rounded border border-[#a8231b] px-2.5 py-1 text-[#a8231b]">Hold</button>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead><tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]"><th className="px-4 py-2">Sector</th><th className="px-4 py-2">Module</th><th className="px-4 py-2">Publish</th><th className="px-4 py-2">Source</th><th className="px-4 py-2">Actions</th></tr></thead>
              <tbody>
                {allErpModules.map((m) => (
                  <tr key={m.id} className="border-b border-[#d4dee3] last:border-b-0">
                    <td className="px-4 py-2">{m.sectorName}</td>
                    <td className="px-4 py-2">{m.title} (<span className="font-mono">{m.id}</span>)</td>
                    <td className="px-4 py-2 font-semibold">{m.approval?.publish ?? "PENDING"}</td>
                    <td className="px-4 py-2 font-mono">{m.approval?.decisionSource ?? "—"}</td>
                    <td className="space-x-2 whitespace-nowrap px-4 py-2">
                      <button type="button" onClick={() => erpDecision(m.id, m.approval, "YES")} className="cursor-pointer text-[#0f6e4c] underline">Approve</button>
                      <button type="button" onClick={() => erpDecision(m.id, m.approval, "PENDING")} className="cursor-pointer text-[#4a5c68] underline">Pending</button>
                      <button type="button" onClick={() => erpDecision(m.id, m.approval, "NO")} className="cursor-pointer text-[#a8231b] underline">Hold</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="rounded-md border border-[#d4dee3] bg-white">
        <div className="border-b border-[#d4dee3] px-4 py-3"><h2 className="text-sm font-semibold">Immutable Approval History (latest {histList.length})</h2></div>
        <div className="divide-y divide-[#d4dee3] md:hidden">
          {histList.map((h) => (
            <div key={h.id} className="space-y-1 p-3 text-xs">
              <div className="flex justify-between gap-2"><span className="font-mono font-semibold text-[#00647d]">{h.targetType}</span><span className="font-mono text-[10px] text-[#4a5c68]">{formatDateTime(h.createdAt)}</span></div>
              <p className="break-all font-mono">{h.targetKey}</p>
              <p className="text-[#4a5c68]">{h.actorNameSnapshot || "Seed"} — {h.reason || "—"}</p>
            </div>
          ))}
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-xs">
            <thead><tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]"><th className="px-4 py-2">When</th><th className="px-4 py-2">Type</th><th className="px-4 py-2">Target</th><th className="px-4 py-2">Actor</th><th className="px-4 py-2">Reason</th></tr></thead>
            <tbody>
              {histList.map((h) => (
                <tr key={h.id} className="border-b border-[#d4dee3] last:border-b-0">
                  <td className="px-4 py-2 font-mono whitespace-nowrap">{formatDateTime(h.createdAt)}</td>
                  <td className="px-4 py-2 font-mono">{h.targetType}</td>
                  <td className="px-4 py-2 font-mono">{h.targetKey}</td>
                  <td className="px-4 py-2">{h.actorNameSnapshot || "Seed"}</td>
                  <td className="px-4 py-2">{h.reason || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
