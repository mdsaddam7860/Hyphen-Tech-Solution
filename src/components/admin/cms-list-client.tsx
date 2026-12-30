"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminFetch } from "./api-client";

type EntryRow = {
  id: string;
  kind: string;
  slug: string;
  path: string;
  title: string;
  workflowStatus: string;
  contentUpdatedAt: string;
  metaDescription: string;
};

export function CmsListClient({
  heading,
  defaultKind,
  entries,
  canCreate,
}: {
  heading: string;
  defaultKind: string;
  entries: EntryRow[];
  canCreate: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [path, setPath] = useState("");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const computedPath =
      path ||
      (defaultKind === "ARTICLE"
        ? `/blog/${slug}`
        : defaultKind === "CASE_STUDY"
          ? `/case-studies/${slug}`
          : defaultKind === "SERVICE"
            ? `/services/${slug}`
            : defaultKind === "PLATFORM"
              ? `/platforms/${slug}`
              : defaultKind === "INTEGRATION"
                ? `/integrations/${slug}`
                : defaultKind === "INDUSTRY"
                  ? `/industries/${slug}`
                  : `/${slug}`);
    const res = await adminFetch<{ entry?: { id: string } }>("/api/admin/cms/entries", {
      method: "POST",
      body: JSON.stringify({
        kind: defaultKind,
        title,
        slug,
        path: computedPath,
        label: title,
        summary,
        blocksJson: [{ type: "text", heading: "Overview", body: [summary] }],
      }),
    });
    setBusy(false);
    if (!res.ok || !res.data.entry) {
      setError(res.error || "Could not create draft.");
      return;
    }
    router.push(`/admin/cms/entry/${res.data.entry.id}`);
  }

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">{heading}</h1>
          <p className="text-sm text-[#4a5c68]">{entries.length} entries. CMS workflow state never overrides business approval gates.</p>
        </div>
        {canCreate ? (
          <button type="button" onClick={() => setOpen((v) => !v)} className="btn btn-primary !min-h-10 w-full !text-sm sm:w-auto">
            {open ? "Close" : "New draft"}
          </button>
        ) : null}
      </div>

      {open ? (
        <form onSubmit={onCreate} className="grid grid-cols-1 gap-3 rounded-md border border-[#d4dee3] bg-white p-4 md:grid-cols-2">
          {error ? <p className="text-sm text-[#a8231b] md:col-span-2">{error}</p> : null}
          <div className="field min-w-0"><label htmlFor="c-title">Title</label><input id="c-title" required className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="field min-w-0"><label htmlFor="c-slug">Slug</label><input id="c-slug" required pattern="[a-z0-9-]+" placeholder="my-page" className="input font-mono" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} /></div>
          <div className="field min-w-0"><label htmlFor="c-path">Path (optional override)</label><input id="c-path" placeholder="/blog/my-page" className="input font-mono" value={path} onChange={(e) => setPath(e.target.value)} /></div>
          <div className="field min-w-0"><label htmlFor="c-summary">Summary</label><input id="c-summary" required className="input" value={summary} onChange={(e) => setSummary(e.target.value)} /></div>
          <div className="flex justify-end md:col-span-2"><button type="submit" disabled={busy} className="btn btn-primary !min-h-10 w-full !text-sm sm:w-auto">{busy ? "Creating..." : "Create draft"}</button></div>
        </form>
      ) : null}

      <div className="space-y-3 md:hidden">
        {entries.map((e) => (
          <div key={e.id} className="rounded-md border border-[#d4dee3] bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 font-semibold text-[#0b1b26] break-words">{e.title}</p>
              <span className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] ${e.workflowStatus === "PUBLISHED" ? "border-[#0f6e4c] text-[#0f6e4c]" : e.workflowStatus === "IN_REVIEW" ? "border-[#00647d] text-[#00647d]" : "border-[#6b7f8c] text-[#4a5c68]"}`}>
                {e.workflowStatus}
              </span>
            </div>
            <p className="mt-1 break-all font-mono text-xs text-[#4a5c68]">{e.path}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#d4dee3] pt-2.5 text-xs">
              <span>Meta: {e.metaDescription ? <strong className="text-[#0f6e4c]">OK</strong> : <strong className="text-[#a8231b]">Missing</strong>} · <span className="font-mono text-[#4a5c68]">{e.contentUpdatedAt}</span></span>
              <Link href={`/admin/cms/entry/${e.id}`} className="font-semibold text-[#00647d] underline">Edit</Link>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-md border border-[#d4dee3] bg-white md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-xs font-semibold text-[#4a5c68]">
              <th className="px-4 py-2.5">Title</th>
              <th className="px-4 py-2.5">Path</th>
              <th className="px-4 py-2.5">Workflow</th>
              <th className="px-4 py-2.5">Meta desc.</th>
              <th className="px-4 py-2.5">Updated</th>
              <th className="px-4 py-2.5">Action</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-b border-[#d4dee3] last:border-b-0">
                <td className="px-4 py-2.5 font-medium">{e.title}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{e.path}</td>
                <td className="px-4 py-2.5">
                  <span className={`inline-block rounded border px-2 py-0.5 font-mono text-[11px] ${e.workflowStatus === "PUBLISHED" ? "border-[#0f6e4c] text-[#0f6e4c]" : e.workflowStatus === "IN_REVIEW" ? "border-[#00647d] text-[#00647d]" : "border-[#6b7f8c] text-[#4a5c68]"}`}>
                    {e.workflowStatus}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-xs">
                  {e.metaDescription ? <span className="text-[#0f6e4c]">OK</span> : <span className="text-[#a8231b]">Missing</span>}
                </td>
                <td className="px-4 py-2.5 font-mono text-xs">{e.contentUpdatedAt}</td>
                <td className="px-4 py-2.5"><Link href={`/admin/cms/entry/${e.id}`} className="text-xs font-semibold">Edit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
