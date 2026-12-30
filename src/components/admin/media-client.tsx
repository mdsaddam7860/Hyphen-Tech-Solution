"use client";

import { useState } from "react";
import { adminFetch } from "./api-client";

type Asset = { id: string; filename: string; publicUrl: string; mimeType: string; sizeBytes: number; altText: string | null; isDecorative: boolean; provider: string };

export function MediaClient({ initial, canUpload, canDelete }: { initial: Asset[]; canUpload: boolean; canDelete: boolean }) {
  const [assets, setAssets] = useState(initial);
  const [altText, setAltText] = useState("");
  const [isDecorative, setIsDecorative] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  async function onUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) { setErr("Select a file."); return; }
    setErr(""); setMsg("");
    const fd = new FormData();
    fd.set("file", file);
    fd.set("altText", altText);
    fd.set("isDecorative", String(isDecorative));
    const res = await adminFetch<{ asset?: Asset }>("/api/admin/media", { method: "POST", body: fd });
    if (res.ok && res.data.asset) {
      setAssets([res.data.asset, ...assets]);
      setFile(null); setAltText(""); setIsDecorative(false); setMsg("Uploaded.");
    } else setErr(res.error || "Upload failed.");
  }

  async function onDelete(id: string) {
    const res = await adminFetch(`/api/admin/media/${id}`, { method: "DELETE" });
    if (res.ok) setAssets(assets.filter((a) => a.id !== id));
  }

  return (
    <div className="min-w-0 space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">Media library</h1>
        <p className="text-sm text-[#4a5c68]">Alt text is required unless marked decorative. Allowed: PNG, JPEG, WebP, GIF, PDF.</p>
      </div>
      {canUpload ? (
        <form onSubmit={onUpload} className="grid grid-cols-1 gap-3 rounded-md border border-[#d4dee3] bg-white p-4 md:grid-cols-2 xl:grid-cols-4">
          {err ? <p role="alert" className="text-xs text-[#a8231b] md:col-span-2 xl:col-span-4">{err}</p> : null}
          {msg ? <p className="text-xs text-[#0f6e4c] md:col-span-2 xl:col-span-4">{msg}</p> : null}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="w-full min-w-0 text-xs file:mr-2 file:cursor-pointer file:rounded file:border file:border-[#d4dee3] file:bg-[#f4f7f8] file:px-2.5 file:py-1.5 file:text-xs" />
          <input placeholder="Alt text" value={altText} disabled={isDecorative} onChange={(e) => setAltText(e.target.value)} className="input !min-h-10 !text-xs xl:col-span-2" />
          <button type="submit" className="btn btn-primary !min-h-10 w-full !text-xs">Upload</button>
          <label className="flex items-center gap-2 text-xs md:col-span-2 xl:col-span-4">
            <input type="checkbox" checked={isDecorative} onChange={(e) => setIsDecorative(e.target.checked)} /> Mark decorative (no alt text required)
          </label>
        </form>
      ) : null}
      <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {assets.length === 0 ? <p className="text-xs text-[#4a5c68]">No uploaded media yet. Core logos stay in <code>public/brand/</code>.</p> : assets.map((a) => (
          <div key={a.id} className="min-w-0 rounded-md border border-[#d4dee3] bg-white p-3 text-xs">
            {a.mimeType.startsWith("image/") ? (
              <div className="mb-2.5 aspect-[16/10] w-full overflow-hidden rounded border border-[#d4dee3] bg-[#f4f7f8]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.publicUrl} alt={a.altText || a.filename} className="h-full w-full object-cover" />
              </div>
            ) : (
              <div className="mb-2.5 flex aspect-[16/10] w-full items-center justify-center rounded border border-[#d4dee3] bg-[#f4f7f8] font-mono text-xs text-[#4a5c68]">
                PDF
              </div>
            )}
            <p className="truncate font-medium">{a.filename}</p>
            <p className="mt-0.5 font-mono text-[11px] text-[#4a5c68]">{a.provider} · {(a.sizeBytes / 1024).toFixed(1)} KB</p>
            <p className="mt-1">Alt: <strong className={a.isDecorative || a.altText ? "text-[#0f6e4c]" : "text-[#a8231b]"}>{a.isDecorative ? "Decorative" : a.altText ? "set" : "missing"}</strong></p>
            <div className="mt-2 flex flex-wrap gap-3">
              <a href={a.publicUrl} target="_blank" rel="noopener noreferrer" className="underline">Open</a>
              {canDelete ? <button type="button" onClick={() => onDelete(a.id)} className="cursor-pointer text-[#a8231b] underline">Delete</button> : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
