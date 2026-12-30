"use client";

import { useState } from "react";
import { adminFetch } from "./api-client";

type FaqRow = { id: string; scope: string; question: string; answer: string; requiredClaimKey: string | null; sortOrder: number; workflowStatus: string };

export function FaqsClient({ initial, canEdit, canDelete }: { initial: FaqRow[]; canEdit: boolean; canDelete: boolean }) {
  const [items, setItems] = useState(initial);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [scope, setScope] = useState("HOME");
  const [msg, setMsg] = useState("");

  async function reload() {
    const r = await adminFetch<{ items: FaqRow[] }>("/api/admin/cms/faqs");
    if (r.ok) setItems(r.data.items);
  }

  async function addFaq(e: React.FormEvent) {
    e.preventDefault();
    const res = await adminFetch("/api/admin/cms/faqs", { method: "POST", body: JSON.stringify({ scope, question, answer, sortOrder: items.length + 1 }) });
    if (res.ok) { setQuestion(""); setAnswer(""); setMsg("FAQ added and public cache invalidated."); await reload(); }
    else setMsg(res.error || "Failed.");
  }

  async function removeFaq(id: string) {
    const res = await adminFetch(`/api/admin/cms/faqs/${id}`, { method: "DELETE" });
    if (res.ok) await reload();
  }

  return (
    <div className="min-w-0 space-y-5">
      <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">FAQs</h1>
      {msg ? <p className="rounded border border-[#0f6e4c] bg-[#f1faf6] px-3 py-2 text-xs text-[#0f6e4c]">{msg}</p> : null}
      {canEdit ? (
        <form onSubmit={addFaq} className="space-y-3 rounded-md border border-[#d4dee3] bg-white p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="field"><label htmlFor="fq-scope">Scope</label><select id="fq-scope" className="input" value={scope} onChange={(e) => setScope(e.target.value)}><option value="HOME">HOME</option><option value="SERVICE">SERVICE</option><option value="GENERAL">GENERAL</option></select></div>
            <div className="field md:col-span-2"><label htmlFor="fq-q">Question</label><input id="fq-q" required className="input" value={question} onChange={(e) => setQuestion(e.target.value)} /></div>
          </div>
          <div className="field"><label htmlFor="fq-a">Answer</label><textarea id="fq-a" required rows={2} className="input" value={answer} onChange={(e) => setAnswer(e.target.value)} /></div>
          <button type="submit" className="btn btn-primary !min-h-10 w-full !text-sm sm:w-auto">Add FAQ</button>
        </form>
      ) : null}

      <div className="space-y-2.5 md:hidden">
        {items.map((f) => (
          <div key={f.id} className="space-y-1.5 rounded-md border border-[#d4dee3] bg-white p-3.5 text-xs">
            <div className="flex justify-between gap-2 font-mono text-[10px] text-[#4a5c68]">
              <span>{f.scope}</span>
              <span>{f.requiredClaimKey || "—"}</span>
            </div>
            <p className="font-semibold text-[#0b1b26]">{f.question}</p>
            <p className="text-[#4a5c68]">{f.answer}</p>
            {canDelete ? <button type="button" onClick={() => removeFaq(f.id)} className="cursor-pointer text-[#a8231b] underline">Delete</button> : null}
          </div>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-md border border-[#d4dee3] bg-white md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead><tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-xs text-[#4a5c68]"><th className="px-4 py-2">Scope</th><th className="px-4 py-2">Question</th><th className="px-4 py-2">Claim gate</th><th className="px-4 py-2">Action</th></tr></thead>
          <tbody>
            {items.map((f) => (
              <tr key={f.id} className="border-b border-[#d4dee3] last:border-b-0">
                <td className="px-4 py-2.5 font-mono text-xs">{f.scope}</td>
                <td className="px-4 py-2.5"><p className="font-medium">{f.question}</p><p className="text-xs text-[#4a5c68]">{f.answer}</p></td>
                <td className="px-4 py-2.5 font-mono text-xs">{f.requiredClaimKey || "—"}</td>
                <td className="px-4 py-2.5">{canDelete ? <button type="button" onClick={() => removeFaq(f.id)} className="cursor-pointer text-xs text-[#a8231b] underline">Delete</button> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
