"use client";

import { formatDateTime } from "@/lib/format-date";

import Link from "next/link";
import { useState } from "react";
import { adminFetch } from "./api-client";

type BlockItem = {
  type: "text" | "list" | "steps" | "flow" | "table" | "faq";
  heading: string;
  id?: string;
  intro?: string;
  body?: string[];
  items?: { title?: string; text?: string; question?: string; answer?: string }[];
  steps?: string[];
  columns?: string[];
  rows?: string[][];
  requiresServiceKey?: string;
  requiresPlatformKey?: string;
  dynamicErpSectors?: boolean;
};

type SeoData = {
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string | null;
  secondaryKeywords: string[];
  canonicalUrl: string | null;
  allowIndexing: boolean;
  includeInSitemap: boolean;
  ogTitle: string | null;
  ogDescription: string | null;
  schemaType: string;
  regionalTarget: string;
  regionalKeywords: string[];
};

type GateInfo = { isLive: boolean; blockers: string[] };

type EntryDetail = {
  id: string;
  kind: string;
  slug: string;
  path: string;
  title: string;
  label: string;
  summary: string;
  workflowStatus: string;
  relatedPaths: string[];
  blocksJson: BlockItem[];
  seoMetadata: SeoData | null;
  revisions: { id: string; versionNumber: number; changeNote: string | null; createdAt: string; createdBy: { name: string } | null }[];
};

export function EntryEditorClient({
  initial,
  canEditBody,
  canEditSeo,
  canSubmitReview,
  canPublish,
  contentSource = "db",
  initialGate,
}: {
  initial: EntryDetail;
  canEditBody: boolean;
  canEditSeo: boolean;
  canSubmitReview: boolean;
  canPublish: boolean;
  contentSource?: "file" | "db";
  initialGate?: GateInfo;
}) {
  const [tab, setTab] = useState<"content" | "seo" | "related" | "history">("content");
  const [title, setTitle] = useState(initial.title);
  const [label, setLabel] = useState(initial.label);
  const [slug, setSlug] = useState(initial.slug);
  const [path, setPath] = useState(initial.path);
  const [summary, setSummary] = useState(initial.summary);
  const [relatedText, setRelatedText] = useState(initial.relatedPaths.join("\n"));
  const [blocks, setBlocks] = useState<BlockItem[]>(Array.isArray(initial.blocksJson) ? initial.blocksJson : []);
  const [workflowStatus, setWorkflowStatus] = useState(initial.workflowStatus);
  const [gate, setGate] = useState<GateInfo | undefined>(initialGate);
  const [seo, setSeo] = useState<SeoData>(
    initial.seoMetadata ?? {
      metaTitle: initial.title,
      metaDescription: "",
      focusKeyword: "",
      secondaryKeywords: [],
      canonicalUrl: "",
      allowIndexing: true,
      includeInSitemap: true,
      ogTitle: "",
      ogDescription: "",
      schemaType: "WEB_PAGE",
      regionalTarget: "GLOBAL",
      regionalKeywords: [],
    },
  );
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  function moveBlock(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= blocks.length) return;
    const copy = [...blocks];
    const tmp = copy[idx]!;
    copy[idx] = copy[target]!;
    copy[target] = tmp;
    setBlocks(copy);
  }

  function updateBlock(idx: number, patch: Partial<BlockItem>) {
    const next = [...blocks];
    next[idx] = { ...next[idx]!, ...patch };
    setBlocks(next);
  }

  async function saveContent() {
    setBusy(true); setMsg(""); setErr("");
    const res = await adminFetch(`/api/admin/cms/entries/${initial.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        title,
        label,
        slug,
        path,
        summary,
        relatedPaths: relatedText.split("\n").map((s) => s.trim()).filter(Boolean),
        blocksJson: blocks,
        changeNote: "Saved from Admin Editor",
      }),
    });
    setBusy(false);
    if (res.ok) setMsg("Content saved and public route cache invalidated.");
    else setErr(res.error || "Save failed.");
  }

  async function saveSeo() {
    setBusy(true); setMsg(""); setErr("");
    const res = await adminFetch(`/api/admin/seo/${initial.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        metaTitle: seo.metaTitle,
        metaDescription: seo.metaDescription,
        focusKeyword: seo.focusKeyword || null,
        secondaryKeywords: seo.secondaryKeywords,
        canonicalUrl: seo.canonicalUrl || null,
        allowIndexing: seo.allowIndexing,
        includeInSitemap: seo.includeInSitemap,
        ogTitle: seo.ogTitle || null,
        ogDescription: seo.ogDescription || null,
        schemaType: seo.schemaType,
        regionalTarget: seo.regionalTarget,
        regionalKeywords: seo.regionalKeywords,
      }),
    });
    setBusy(false);
    if (res.ok) setMsg("SEO metadata saved and public route cache invalidated.");
    else setErr(res.error || "SEO save failed.");
  }

  async function transition(targetStatus: "DRAFT" | "IN_REVIEW" | "PUBLISHED" | "ARCHIVED") {
    setBusy(true); setMsg(""); setErr("");
    const res = await adminFetch<{ entry?: { workflowStatus: string }; gate?: GateInfo }>(
      `/api/admin/cms/entries/${initial.id}/workflow`,
      {
        method: "POST",
        body: JSON.stringify({ targetStatus }),
      },
    );
    setBusy(false);
    if (res.ok && res.data.entry) {
      setWorkflowStatus(res.data.entry.workflowStatus);
      if (res.data.gate) setGate(res.data.gate);
      setMsg(`Workflow moved to ${res.data.entry.workflowStatus}.`);
    } else setErr(res.error || "Transition rejected.");
  }

  const metaOk = seo.metaDescription.trim().length > 0;
  const titleLen = seo.metaTitle.length;

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="break-all font-mono text-xs text-[#4a5c68]">
            <Link href="/admin/cms/pages">CMS</Link> / {initial.kind} / {path}
          </p>
          <h1 className="mt-0.5 break-words text-xl font-semibold text-[#0b1b26] sm:text-2xl">Edit: {title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={path} target="_blank" rel="noopener noreferrer" className="btn btn-secondary !min-h-10 flex-1 !px-3 !text-sm sm:flex-none">
            Preview URL
          </a>
          {tab === "seo" ? (
            canEditSeo ? (
              <button type="button" onClick={saveSeo} disabled={busy} className="btn btn-primary !min-h-10 flex-1 !px-4 !text-sm sm:flex-none">
                {busy ? "Saving..." : "Save SEO"}
              </button>
            ) : null
          ) : canEditBody ? (
            <button type="button" onClick={saveContent} disabled={busy} className="btn btn-primary !min-h-10 flex-1 !px-4 !text-sm sm:flex-none">
              {busy ? "Saving..." : "Save draft"}
            </button>
          ) : null}
        </div>
      </div>

      {contentSource === "file" ? (
        <div role="alert" className="rounded border border-[#b45309] bg-[#fffbeb] px-3 py-2 text-xs text-[#78350f]">
          <strong>Notice:</strong> <code>CONTENT_SOURCE</code> is currently <code>file</code>. Database edits are saved to PostgreSQL, but the public website reads static files until you set <code>CONTENT_SOURCE=db</code> in <code>.env.local</code> and restart.
        </div>
      ) : null}

      {msg ? <p className="rounded border border-[#0f6e4c] bg-[#f1faf6] px-3 py-2 text-xs text-[#0f6e4c]">{msg}</p> : null}
      {err ? <p role="alert" className="rounded border border-[#a8231b] bg-[#fdf3f2] px-3 py-2 text-xs text-[#a8231b]">{err}</p> : null}

      <div className="-mx-1 flex gap-1 overflow-x-auto border-b border-[#d4dee3] px-1">
        {(["content", "seo", "related", "history"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`shrink-0 cursor-pointer border-b-2 px-3.5 py-2 text-sm font-medium capitalize sm:px-4 ${
              tab === t ? "border-[#00647d] text-[#00647d]" : "border-transparent text-[#4a5c68]"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 xl:gap-6">
        <div className="min-w-0 space-y-4 xl:col-span-2">
          {tab === "content" ? (
            <div className="space-y-4 rounded-md border border-[#d4dee3] bg-white p-4 sm:p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="field min-w-0">
                  <label htmlFor="ed-title">Title</label>
                  <input id="ed-title" disabled={!canEditBody} className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div className="field min-w-0">
                  <label htmlFor="ed-label">Short label (menus/cards)</label>
                  <input id="ed-label" disabled={!canEditBody} className="input" value={label} onChange={(e) => setLabel(e.target.value)} />
                </div>
                <div className="field min-w-0">
                  <label htmlFor="ed-slug">URL slug</label>
                  <input id="ed-slug" disabled={!canEditBody} className="input font-mono" value={slug} onChange={(e) => setSlug(e.target.value)} />
                </div>
                <div className="field min-w-0">
                  <label htmlFor="ed-path">Full path</label>
                  <input id="ed-path" disabled={!canEditBody} className="input font-mono" value={path} onChange={(e) => setPath(e.target.value)} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="ed-summary">Summary</label>
                <textarea id="ed-summary" disabled={!canEditBody} rows={2} className="input" value={summary} onChange={(e) => setSummary(e.target.value)} />
              </div>

              <div className="border-t border-[#d4dee3] pt-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">Page sections ({blocks.length})</h2>
                  {canEditBody ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setBlocks([...blocks, { type: "text", heading: "New section", body: ["Enter section text."] }])}
                        className="cursor-pointer rounded border border-[#00647d] px-2.5 py-1 text-xs font-medium text-[#00647d]"
                      >
                        + Text
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlocks([...blocks, { type: "list", heading: "New list", items: [{ title: "Item", text: "Description" }] }])}
                        className="cursor-pointer rounded border border-[#00647d] px-2.5 py-1 text-xs font-medium text-[#00647d]"
                      >
                        + List
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlocks([...blocks, { type: "faq", heading: "Questions", items: [{ question: "Question?", answer: "Answer." }] }])}
                        className="cursor-pointer rounded border border-[#00647d] px-2.5 py-1 text-xs font-medium text-[#00647d]"
                      >
                        + FAQ
                      </button>
                    </div>
                  ) : null}
                </div>

                <div className="space-y-3">
                  {blocks.map((blk, i) => (
                    <div key={`${blk.type}-${i}`} className="min-w-0 rounded border border-[#d4dee3] bg-[#f4f7f8] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-[#00647d]">{blk.type.toUpperCase()}</span>
                          {blk.requiresServiceKey ? (
                            <span className="rounded border border-[#6b7f8c] px-1.5 py-0.5 font-mono text-[10px] text-[#4a5c68]">
                              gated: {blk.requiresServiceKey}
                            </span>
                          ) : null}
                          {blk.requiresPlatformKey ? (
                            <span className="rounded border border-[#6b7f8c] px-1.5 py-0.5 font-mono text-[10px] text-[#4a5c68]">
                              platform: {blk.requiresPlatformKey}
                            </span>
                          ) : null}
                          {blk.dynamicErpSectors ? (
                            <span className="rounded border border-[#6b7f8c] px-1.5 py-0.5 font-mono text-[10px] text-[#4a5c68]">
                              dynamic ERP
                            </span>
                          ) : null}
                        </div>
                        {canEditBody ? (
                          <div className="flex flex-wrap gap-3 text-xs">
                            <button type="button" onClick={() => moveBlock(i, -1)} className="cursor-pointer underline">Up</button>
                            <button type="button" onClick={() => moveBlock(i, 1)} className="cursor-pointer underline">Down</button>
                            <button type="button" onClick={() => setBlocks(blocks.filter((_, idx) => idx !== i))} className="cursor-pointer text-[#a8231b] underline">Remove</button>
                          </div>
                        ) : null}
                      </div>

                      <input
                        disabled={!canEditBody}
                        className="input mt-2 !min-h-10 !text-sm"
                        value={blk.heading}
                        onChange={(e) => updateBlock(i, { heading: e.target.value })}
                      />

                      {blk.type === "text" ? (
                        <textarea
                          disabled={!canEditBody}
                          rows={3}
                          className="input mt-2 !text-sm"
                          value={(blk.body ?? []).join("\n\n")}
                          onChange={(e) =>
                            updateBlock(i, {
                              body: e.target.value.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean),
                            })
                          }
                        />
                      ) : null}

                      {(blk.type === "list" || blk.type === "steps") && !blk.dynamicErpSectors ? (
                        <div className="mt-2 space-y-2">
                          {(blk.items ?? []).map((it, j) => (
                            <div key={j} className="grid grid-cols-1 gap-2 rounded border border-[#d4dee3] bg-white p-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
                              <input
                                disabled={!canEditBody}
                                placeholder="Item title"
                                className="input !min-h-9 !text-xs"
                                value={it.title ?? ""}
                                onChange={(e) => {
                                  const items = [...(blk.items ?? [])];
                                  items[j] = { ...it, title: e.target.value };
                                  updateBlock(i, { items });
                                }}
                              />
                              <input
                                disabled={!canEditBody}
                                placeholder="Description"
                                className="input !min-h-9 !text-xs"
                                value={it.text ?? ""}
                                onChange={(e) => {
                                  const items = [...(blk.items ?? [])];
                                  items[j] = { ...it, text: e.target.value };
                                  updateBlock(i, { items });
                                }}
                              />
                              {canEditBody ? (
                                <button
                                  type="button"
                                  onClick={() => updateBlock(i, { items: (blk.items ?? []).filter((_, k) => k !== j) })}
                                  className="cursor-pointer px-2 text-xs text-[#a8231b] underline"
                                >
                                  Del
                                </button>
                              ) : null}
                            </div>
                          ))}
                          {canEditBody ? (
                            <button
                              type="button"
                              onClick={() => updateBlock(i, { items: [...(blk.items ?? []), { title: "New item", text: "" }] })}
                              className="cursor-pointer text-xs font-medium text-[#00647d] underline"
                            >
                              + Add item
                            </button>
                          ) : null}
                        </div>
                      ) : null}

                      {blk.type === "flow" ? (
                        <textarea
                          disabled={!canEditBody}
                          rows={3}
                          placeholder="One step per line"
                          className="input mt-2 font-mono !text-xs"
                          value={(blk.steps ?? []).join("\n")}
                          onChange={(e) => updateBlock(i, { steps: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })}
                        />
                      ) : null}

                      {blk.type === "faq" ? (
                        <div className="mt-2 space-y-2">
                          {(blk.items ?? []).map((it, j) => (
                            <div key={j} className="space-y-1.5 rounded border border-[#d4dee3] bg-white p-2">
                              <input
                                disabled={!canEditBody}
                                placeholder="Question"
                                className="input !min-h-9 !text-xs"
                                value={it.question ?? ""}
                                onChange={(e) => {
                                  const items = [...(blk.items ?? [])];
                                  items[j] = { ...it, question: e.target.value };
                                  updateBlock(i, { items });
                                }}
                              />
                              <textarea
                                disabled={!canEditBody}
                                rows={2}
                                placeholder="Answer"
                                className="input !text-xs"
                                value={it.answer ?? ""}
                                onChange={(e) => {
                                  const items = [...(blk.items ?? [])];
                                  items[j] = { ...it, answer: e.target.value };
                                  updateBlock(i, { items });
                                }}
                              />
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {blk.type === "table" ? (
                        <p className="mt-1.5 text-xs text-[#4a5c68]">
                          Table block ({blk.columns?.length ?? 0} cols × {blk.rows?.length ?? 0} rows). Update structured rows via API.
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {tab === "seo" ? (
            <div className="space-y-4 rounded-md border border-[#d4dee3] bg-white p-4 sm:p-5">
              <div className="field">
                <label htmlFor="seo-title">SEO title ({titleLen} chars)</label>
                <input id="seo-title" disabled={!canEditSeo} className="input" value={seo.metaTitle} onChange={(e) => setSeo({ ...seo, metaTitle: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="seo-desc">Meta description ({seo.metaDescription.length} chars)</label>
                <textarea id="seo-desc" disabled={!canEditSeo} rows={3} className="input" value={seo.metaDescription} onChange={(e) => setSeo({ ...seo, metaDescription: e.target.value })} />
              </div>
              <div className="rounded border border-[#d4dee3] bg-[#f4f7f8] p-3 text-xs">
                <p className="font-mono text-[#4a5c68]">Search preview</p>
                <p className="mt-1 break-words text-base font-medium text-[#004c60]">{seo.metaTitle || title}</p>
                <p className="break-all text-[#0f6e4c]">https://www.hyphentechsolution.com{path}</p>
                <p className="mt-0.5 break-words text-[#4a5c68]">{seo.metaDescription || "No description yet"}</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="field min-w-0"><label htmlFor="seo-kw">Focus keyword</label><input id="seo-kw" disabled={!canEditSeo} className="input" value={seo.focusKeyword ?? ""} onChange={(e) => setSeo({ ...seo, focusKeyword: e.target.value })} /></div>
                <div className="field min-w-0"><label htmlFor="seo-canon">Canonical URL (blank = self)</label><input id="seo-canon" disabled={!canEditSeo} className="input font-mono" value={seo.canonicalUrl ?? ""} onChange={(e) => setSeo({ ...seo, canonicalUrl: e.target.value })} /></div>
                <div className="field min-w-0"><label htmlFor="seo-schema">Schema type</label><select id="seo-schema" disabled={!canEditSeo} className="input" value={seo.schemaType} onChange={(e) => setSeo({ ...seo, schemaType: e.target.value })}><option value="WEB_PAGE">WebPage</option><option value="SERVICE">Service</option><option value="CONTACT_PAGE">ContactPage</option><option value="BLOG_POSTING">BlogPosting</option><option value="ARTICLE">Article</option></select></div>
                <div className="field min-w-0"><label htmlFor="seo-region">Regional setting</label><select id="seo-region" disabled={!canEditSeo} className="input" value={seo.regionalTarget} onChange={(e) => setSeo({ ...seo, regionalTarget: e.target.value })}><option value="GLOBAL">Global</option><option value="INDIA">India</option><option value="UAE">UAE</option></select></div>
              </div>
              <div className="flex flex-wrap gap-5 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" disabled={!canEditSeo} checked={seo.allowIndexing} onChange={(e) => setSeo({ ...seo, allowIndexing: e.target.checked })} /> Allow indexing</label>
                <label className="flex items-center gap-2"><input type="checkbox" disabled={!canEditSeo} checked={seo.includeInSitemap} onChange={(e) => setSeo({ ...seo, includeInSitemap: e.target.checked })} /> Include in sitemap</label>
              </div>
            </div>
          ) : null}

          {tab === "related" ? (
            <div className="space-y-3 rounded-md border border-[#d4dee3] bg-white p-4 sm:p-5">
              <label htmlFor="ed-rel" className="text-sm font-semibold">Related paths (one per line)</label>
              <textarea id="ed-rel" disabled={!canEditBody} rows={6} className="input font-mono text-xs" value={relatedText} onChange={(e) => setRelatedText(e.target.value)} />
            </div>
          ) : null}

          {tab === "history" ? (
            <div className="rounded-md border border-[#d4dee3] bg-white">
              <div className="divide-y divide-[#d4dee3] md:hidden">
                {initial.revisions.map((r) => (
                  <div key={r.id} className="space-y-1 p-3 text-xs">
                    <div className="flex justify-between gap-2"><span className="font-mono font-semibold">v{r.versionNumber}</span><span className="font-mono text-[10px] text-[#4a5c68]">{formatDateTime(r.createdAt)}</span></div>
                    <p>{r.changeNote || "—"}</p>
                    <p className="text-[#4a5c68]">{r.createdBy?.name || "System"}</p>
                  </div>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead><tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]"><th className="px-4 py-2">Version</th><th className="px-4 py-2">Note</th><th className="px-4 py-2">Author</th><th className="px-4 py-2">When</th></tr></thead>
                  <tbody>
                    {initial.revisions.map((r) => (
                      <tr key={r.id} className="border-b border-[#d4dee3] last:border-b-0">
                        <td className="px-4 py-2 font-mono">v{r.versionNumber}</td>
                        <td className="px-4 py-2">{r.changeNote || "—"}</td>
                        <td className="px-4 py-2">{r.createdBy?.name || "System"}</td>
                        <td className="px-4 py-2 font-mono">{formatDateTime(r.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>

        <aside className="min-w-0 space-y-4">
          {gate ? (
            <div className="rounded-md border border-[#d4dee3] bg-white p-4 text-xs">
              <h2 className="text-sm font-semibold text-[#0b1b26]">Public visibility</h2>
              <p className="mt-1 font-mono font-semibold">
                {gate.isLive && contentSource === "db" ? (
                  <span className="text-[#0f6e4c]">LIVE on public site</span>
                ) : (
                  <span className="text-[#a8231b]">HIDDEN (404 / fallback)</span>
                )}
              </p>
              {gate.blockers.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[#4a5c68]">
                  {gate.blockers.map((b) => <li key={b}>{b}</li>)}
                </ul>
              ) : null}
            </div>
          ) : null}

          <div className="rounded-md border border-[#d4dee3] bg-white p-4">
            <h2 className="text-sm font-semibold text-[#0b1b26]">Publishing workflow</h2>
            <p className="mt-1 font-mono text-xs text-[#00647d]">Current: {workflowStatus}</p>
            <ol className="mt-3 space-y-1.5 text-xs text-[#4a5c68]">
              <li>1. Draft (Editor)</li>
              <li>2. In review</li>
              <li>3. Published (Admin / Super Admin)</li>
            </ol>
            <p className="mt-3 text-[11px] text-[#4a5c68]">
              Business approvals remain separate in <Link href="/admin/cms/approvals">Approvals</Link>. Publishing here never bypasses pending service/platform/ERP approvals.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {canSubmitReview && workflowStatus === "DRAFT" ? <button type="button" onClick={() => transition("IN_REVIEW")} disabled={busy} className="btn btn-secondary !min-h-9 !text-xs">Send for review</button> : null}
              {canPublish && workflowStatus !== "PUBLISHED" ? <button type="button" onClick={() => transition("PUBLISHED")} disabled={busy} className="btn btn-primary !min-h-9 !text-xs">Approve &amp; publish</button> : null}
              {canPublish && workflowStatus === "PUBLISHED" ? <button type="button" onClick={() => transition("DRAFT")} disabled={busy} className="btn btn-secondary !min-h-9 !text-xs">Move back to draft</button> : null}
            </div>
          </div>

          <div className="rounded-md border border-[#d4dee3] bg-white p-4 text-xs">
            <h2 className="text-sm font-semibold text-[#0b1b26]">SEO checks</h2>
            <ul className="mt-3 space-y-1.5">
              <li>Title: <strong className={titleLen > 0 && titleLen <= 65 ? "text-[#0f6e4c]" : "text-[#a8231b]"}>{titleLen > 65 ? `Too long (${titleLen})` : titleLen > 0 ? "OK" : "Missing"}</strong></li>
              <li>Meta description: <strong className={metaOk ? "text-[#0f6e4c]" : "text-[#a8231b]"}>{metaOk ? "OK" : "Missing (required to publish)"}</strong></li>
              <li>Indexing: <strong>{seo.allowIndexing ? "Index" : "No-index"}</strong></li>
              <li>Sitemap: <strong>{seo.includeInSitemap ? "Included" : "Excluded"}</strong></li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
