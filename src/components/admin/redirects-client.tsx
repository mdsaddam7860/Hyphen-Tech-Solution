"use client";

import { useState } from "react";
import { adminFetch } from "./api-client";

type Rule = { id: string; sourcePath: string; destinationPath: string | null; statusCode: number; isActive: boolean; hitCount: number; note: string | null };

export function RedirectsClient({ initial, canEdit }: { initial: Rule[]; canEdit: boolean }) {
  const [rules, setRules] = useState(initial);
  const [sourcePath, setSourcePath] = useState("");
  const [destinationPath, setDestinationPath] = useState("");
  const [statusCode, setStatusCode] = useState(301);
  const [err, setErr] = useState("");

  async function addRule(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    const res = await adminFetch<{ redirect?: Rule }>("/api/admin/seo/redirects", {
      method: "POST",
      body: JSON.stringify({ sourcePath, destinationPath: statusCode === 410 ? null : destinationPath, statusCode, isActive: true }),
    });
    if (res.ok && res.data.redirect) {
      setRules([res.data.redirect, ...rules]);
      setSourcePath(""); setDestinationPath("");
    } else setErr(res.error || "Failed to add redirect.");
  }

  async function delRule(id: string) {
    const res = await adminFetch(`/api/admin/seo/redirects/${id}`, { method: "DELETE" });
    if (res.ok) setRules(rules.filter((r) => r.id !== id));
  }

  return (
    <div className="min-w-0 space-y-5">
      <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">Redirects</h1>
      {canEdit ? (
        <form onSubmit={addRule} className="grid grid-cols-1 gap-3 rounded-md border border-[#d4dee3] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          {err ? <p role="alert" className="text-xs text-[#a8231b] sm:col-span-2 lg:col-span-4">{err}</p> : null}
          <input required placeholder="/old-page" aria-label="Source path" className="input !min-h-10 font-mono !text-xs" value={sourcePath} onChange={(e) => setSourcePath(e.target.value)} />
          <input placeholder="/new-page" aria-label="Destination path" disabled={statusCode === 410} className="input !min-h-10 font-mono !text-xs" value={destinationPath} onChange={(e) => setDestinationPath(e.target.value)} />
          <select aria-label="Status code" className="input !min-h-10 !text-xs" value={statusCode} onChange={(e) => setStatusCode(Number(e.target.value))}><option value={301}>301 Permanent</option><option value={302}>302 Temporary</option><option value={307}>307</option><option value={308}>308</option><option value={410}>410 Gone</option></select>
          <button type="submit" className="btn btn-primary !min-h-10 !text-xs">Add redirect</button>
        </form>
      ) : null}

      <div className="space-y-2.5 md:hidden">
        {rules.length === 0 ? (
          <p className="rounded-md border border-[#d4dee3] bg-white px-4 py-6 text-center text-xs text-[#4a5c68]">No redirects configured.</p>
        ) : (
          rules.map((r) => (
            <div key={r.id} className="space-y-1.5 rounded-md border border-[#d4dee3] bg-white p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-[#00647d]">{r.statusCode}</span>
                <span className="font-mono text-[11px] text-[#4a5c68]">Hits: {r.hitCount}</span>
              </div>
              <p className="break-all font-mono">{r.sourcePath}</p>
              <p className="break-all font-mono text-[#4a5c68]">→ {r.destinationPath ?? "(Gone)"}</p>
              {canEdit ? <div className="pt-1"><button type="button" onClick={() => delRule(r.id)} className="cursor-pointer text-[#a8231b] underline">Delete</button></div> : null}
            </div>
          ))
        )}
      </div>

      <div className="hidden overflow-x-auto rounded-md border border-[#d4dee3] bg-white md:block">
        <table className="w-full border-collapse text-left text-xs">
          <thead><tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]"><th className="px-4 py-2">From</th><th className="px-4 py-2">To</th><th className="px-4 py-2">Code</th><th className="px-4 py-2">Hits</th><th className="px-4 py-2">Action</th></tr></thead>
          <tbody>
            {rules.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-[#4a5c68]">No redirects configured.</td></tr> : rules.map((r) => (
              <tr key={r.id} className="border-b border-[#d4dee3] last:border-b-0">
                <td className="px-4 py-2 font-mono">{r.sourcePath}</td>
                <td className="px-4 py-2 font-mono">{r.destinationPath ?? "(Gone)"}</td>
                <td className="px-4 py-2 font-mono">{r.statusCode}</td>
                <td className="px-4 py-2 font-mono">{r.hitCount}</td>
                <td className="px-4 py-2">{canEdit ? <button type="button" onClick={() => delRule(r.id)} className="cursor-pointer text-[#a8231b] underline">Delete</button> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
