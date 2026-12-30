"use client";

import Link from "next/link";
import { useState } from "react";
import { adminFetch } from "./api-client";

type SeoRow = {
  entryId: string;
  path: string;
  title: string;
  workflowStatus: string;
  metaTitle: string;
  metaDescription: string;
  allowIndexing: boolean;
  includeInSitemap: boolean;
  focusKeyword: string | null;
  secondaryKeywords?: string[];
  canonicalUrl?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  regionalTarget: string;
  regionalKeywords?: string[];
};

const splitCsv = (raw: string) =>
  raw.split(",").map((s) => s.trim()).filter(Boolean);

export function SeoOverviewClient({ initial, canEdit }: { initial: SeoRow[]; canEdit: boolean }) {
  const [rows, setRows] = useState(initial);
  const [selected, setSelected] = useState<SeoRow | null>(initial[0] ?? null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function saveSelected(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setMsg(""); setErr("");
    const res = await adminFetch(`/api/admin/seo/${selected.entryId}`, {
      method: "PATCH",
      body: JSON.stringify({
        metaTitle: selected.metaTitle,
        metaDescription: selected.metaDescription,
        focusKeyword: selected.focusKeyword || null,
        secondaryKeywords: selected.secondaryKeywords ?? [],
        canonicalUrl: selected.canonicalUrl || null,
        ogTitle: selected.ogTitle || null,
        ogDescription: selected.ogDescription || null,
        allowIndexing: selected.allowIndexing,
        includeInSitemap: selected.includeInSitemap,
        regionalTarget: selected.regionalTarget,
        regionalKeywords: selected.regionalKeywords ?? [],
      }),
    });
    if (res.ok) {
      setRows(rows.map((r) => (r.entryId === selected.entryId ? selected : r)));
      setMsg(`Saved SEO metadata for ${selected.path} and invalidated cache.`);
    } else setErr(res.error || "Failed to save SEO.");
  }

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">SEO overview</h1>
          <p className="text-sm text-[#4a5c68]">Audit titles, meta descriptions, indexing directives, focus keywords and regional targets.</p>
        </div>
        <Link href="/admin/seo/redirects" className="btn btn-secondary !min-h-10 w-full !text-sm sm:w-auto">Manage redirects</Link>
      </div>
      {msg ? <p className="rounded border border-[#0f6e4c] bg-[#f1faf6] px-3 py-2 text-xs text-[#0f6e4c]">{msg}</p> : null}
      {err ? <p role="alert" className="rounded border border-[#a8231b] bg-[#fdf3f2] px-3 py-2 text-xs text-[#a8231b]">{err}</p> : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 xl:gap-6">
        <div className="min-w-0 xl:col-span-2">
          <div className="space-y-2.5 md:hidden">
            {rows.map((r) => (
              <button
                type="button"
                key={r.entryId}
                onClick={() => setSelected(r)}
                className={`block w-full cursor-pointer rounded-md border p-3.5 text-left text-xs ${
                  selected?.entryId === r.entryId ? "border-[#00647d] bg-[#eef7f9]" : "border-[#d4dee3] bg-white"
                }`}
              >
                <p className="break-all font-mono font-semibold text-[#0b1b26]">{r.path}</p>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                  <span>Title: {r.metaTitle.length > 65 ? <strong className="text-[#a8231b]">Too long</strong> : <strong className="text-[#0f6e4c]">OK</strong>}</span>
                  <span>Desc: {r.metaDescription ? <strong className="text-[#0f6e4c]">OK</strong> : <strong className="text-[#a8231b]">Missing</strong>}</span>
                  <span>{r.allowIndexing ? "Index" : "No-index"}</span>
                  <span>{r.includeInSitemap ? "Sitemap" : "No sitemap"}</span>
                  <span className="font-mono text-[#00647d]">{r.regionalTarget}</span>
                </div>
              </button>
            ))}
          </div>

          <div className="hidden overflow-x-auto rounded-md border border-[#d4dee3] bg-white md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]">
                  <th className="px-3 py-2">Page</th>
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Desc.</th>
                  <th className="px-3 py-2">Index</th>
                  <th className="px-3 py-2">Sitemap</th>
                  <th className="px-3 py-2">Region</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.entryId} onClick={() => setSelected(r)} className={`cursor-pointer border-b border-[#d4dee3] last:border-b-0 ${selected?.entryId === r.entryId ? "bg-[#eef7f9]" : "hover:bg-[#f9fbfc]"}`}>
                    <td className="px-3 py-2 font-mono">{r.path}</td>
                    <td className="px-3 py-2">{r.metaTitle.length > 65 ? <span className="text-[#a8231b]">Too long</span> : "OK"}</td>
                    <td className="px-3 py-2">{r.metaDescription ? "OK" : <span className="text-[#a8231b]">Missing</span>}</td>
                    <td className="px-3 py-2">{r.allowIndexing ? "Index" : "No-index"}</td>
                    <td className="px-3 py-2">{r.includeInSitemap ? "Yes" : "No"}</td>
                    <td className="px-3 py-2 font-mono">{r.regionalTarget}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {selected ? (
          <form onSubmit={saveSelected} className="min-w-0 space-y-3 self-start rounded-md border border-[#d4dee3] bg-white p-4 text-xs xl:sticky xl:top-16">
            <h2 className="break-all text-sm font-semibold">Edit SEO: <span className="font-mono">{selected.path}</span></h2>
            <div className="field"><label htmlFor="so-t">SEO title ({selected.metaTitle.length} chars)</label><input id="so-t" disabled={!canEdit} className="input !min-h-9 !text-xs" value={selected.metaTitle} onChange={(e) => setSelected({ ...selected, metaTitle: e.target.value })} /></div>
            <div className="field"><label htmlFor="so-d">Meta description ({selected.metaDescription.length} chars)</label><textarea id="so-d" disabled={!canEdit} rows={3} className="input !text-xs" value={selected.metaDescription} onChange={(e) => setSelected({ ...selected, metaDescription: e.target.value })} /></div>
            <div className="field"><label htmlFor="so-k">Focus keyword</label><input id="so-k" disabled={!canEdit} className="input !min-h-9 !text-xs" value={selected.focusKeyword ?? ""} onChange={(e) => setSelected({ ...selected, focusKeyword: e.target.value })} /></div>
            <div className="field"><label htmlFor="so-sk">Secondary keywords (comma-separated)</label><input id="so-sk" disabled={!canEdit} className="input !min-h-9 !text-xs" value={(selected.secondaryKeywords ?? []).join(", ")} onChange={(e) => setSelected({ ...selected, secondaryKeywords: splitCsv(e.target.value) })} /></div>
            <div className="field"><label htmlFor="so-c">Canonical URL (blank = self)</label><input id="so-c" disabled={!canEdit} placeholder="/services/seo" className="input !min-h-9 font-mono !text-xs" value={selected.canonicalUrl ?? ""} onChange={(e) => setSelected({ ...selected, canonicalUrl: e.target.value })} /></div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="field"><label htmlFor="so-r">Regional target</label><select id="so-r" disabled={!canEdit} className="input !min-h-9 !text-xs" value={selected.regionalTarget} onChange={(e) => setSelected({ ...selected, regionalTarget: e.target.value })}><option value="GLOBAL">Global</option><option value="INDIA">India</option><option value="UAE">UAE</option></select></div>
              <div className="field"><label htmlFor="so-rk">Regional keywords</label><input id="so-rk" disabled={!canEdit} className="input !min-h-9 !text-xs" value={(selected.regionalKeywords ?? []).join(", ")} onChange={(e) => setSelected({ ...selected, regionalKeywords: splitCsv(e.target.value) })} /></div>
            </div>
            <div className="field"><label htmlFor="so-ogt">Open Graph title (optional)</label><input id="so-ogt" disabled={!canEdit} className="input !min-h-9 !text-xs" value={selected.ogTitle ?? ""} onChange={(e) => setSelected({ ...selected, ogTitle: e.target.value })} /></div>
            <div className="field"><label htmlFor="so-ogd">Open Graph description (optional)</label><textarea id="so-ogd" disabled={!canEdit} rows={2} className="input !text-xs" value={selected.ogDescription ?? ""} onChange={(e) => setSelected({ ...selected, ogDescription: e.target.value })} /></div>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-1.5"><input type="checkbox" disabled={!canEdit} checked={selected.allowIndexing} onChange={(e) => setSelected({ ...selected, allowIndexing: e.target.checked })} /> Allow indexing</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" disabled={!canEdit} checked={selected.includeInSitemap} onChange={(e) => setSelected({ ...selected, includeInSitemap: e.target.checked })} /> Sitemap</label>
            </div>
            <div className="min-w-0 rounded border border-[#d4dee3] bg-[#f4f7f8] p-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.04em] text-[#4a5c68]">Search preview</p>
              <p className="mt-1 break-words text-sm font-medium text-[#004c60]">{selected.metaTitle || selected.title}</p>
              <p className="break-all text-[11px] text-[#0f6e4c]">https://www.hyphentechsolution.com{selected.path}</p>
              <p className="mt-0.5 break-words text-[#4a5c68]">{selected.metaDescription || "No description yet"}</p>
            </div>
            {canEdit ? <button type="submit" className="btn btn-primary !min-h-9 w-full !text-xs">Save SEO changes</button> : null}
          </form>
        ) : null}
      </div>
    </div>
  );
}
