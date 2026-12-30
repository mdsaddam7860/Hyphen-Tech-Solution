"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminFetch } from "./api-client";

type NavRow = { id: string; location: string; label: string; href: string; sortOrder: number; isVisible: boolean };

const LOCATION_META: { key: string; title: string; hint: string }[] = [
  { key: "HEADER_PRIMARY", title: "Header — Desktop", hint: "Top navigation links shown beside the Services menu on desktop screens." },
  { key: "MOBILE_EXTRA", title: "Header — Mobile Menu", hint: "Additional links inside the mobile Menu drawer." },
  { key: "FOOTER_SERVICES", title: "Footer — Services Links", hint: "Static links in the Footer Services column. Approved service category links are also generated from Services & Approvals." },
  { key: "FOOTER_COMPANY", title: "Footer — Company", hint: "Links inside the Footer Company column." },
  { key: "FOOTER_MARKETS", title: "Footer — Markets", hint: "Region links inside the Footer Markets column." },
  { key: "FOOTER_LEGAL", title: "Footer — Legal", hint: "Legal links shown at the bottom of the footer." },
];

export function NavigationClient({
  initial,
  canEdit,
  contentSource = "db",
}: {
  initial: NavRow[];
  canEdit: boolean;
  contentSource?: "file" | "db";
}) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newLocation, setNewLocation] = useState("HEADER_PRIMARY");
  const [newLabel, setNewLabel] = useState("");
  const [newHref, setNewHref] = useState("");

  function countLocationsForHref(href: string): number {
    return items.filter((i) => i.href === href).length;
  }

  async function toggleVisibility(item: NavRow, applyToAllLocations = false) {
    setBusyId(applyToAllLocations ? `${item.id}:all` : item.id);
    setMsg("");
    setErr("");
    const nextVisible = !item.isVisible;
    const res = await adminFetch<{ item?: NavRow; updatedItems?: NavRow[] }>(`/api/admin/cms/navigation/${item.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isVisible: nextVisible, applyToAllLocations }),
    });
    setBusyId(null);

    if (!res.ok) {
      setErr(res.error || "Could not update navigation item.");
      return;
    }

    if (res.data.updatedItems?.length) {
      const byId = new Map(res.data.updatedItems.map((u) => [u.id, u]));
      setItems((prev) => prev.map((x) => byId.get(x.id) ?? x));
      setMsg(`${item.href} set to ${nextVisible ? "Visible" : "Hidden"} across ${res.data.updatedItems.length} menu location(s).`);
    } else if (res.data.item) {
      setItems((prev) => prev.map((x) => (x.id === item.id ? res.data.item! : x)));
      setMsg(`${item.label} (${item.location}) is now ${res.data.item.isVisible ? "Visible" : "Hidden"}.`);
    }
    router.refresh();
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    setBusyId("create");
    const res = await adminFetch<{ item?: NavRow }>("/api/admin/cms/navigation", {
      method: "POST",
      body: JSON.stringify({
        location: newLocation,
        label: newLabel.trim(),
        href: newHref.trim(),
        sortOrder: items.filter((x) => x.location === newLocation).length + 1,
        isVisible: true,
      }),
    });
    setBusyId(null);
    if (!res.ok || !res.data.item) {
      setErr(res.error || "Could not add navigation link.");
      return;
    }
    setItems((prev) => [...prev, res.data.item!]);
    setNewLabel("");
    setNewHref("");
    setMsg(`Added "${res.data.item.label}" to ${res.data.item.location}.`);
    router.refresh();
  }

  async function removeItem(item: NavRow) {
    setBusyId(`${item.id}:del`);
    setMsg("");
    setErr("");
    const res = await adminFetch(`/api/admin/cms/navigation/${item.id}`, { method: "DELETE" });
    setBusyId(null);
    if (!res.ok) {
      setErr(res.error || "Could not delete navigation link.");
      return;
    }
    setItems((prev) => prev.filter((x) => x.id !== item.id));
    setMsg(`Removed "${item.label}" from ${item.location}.`);
    router.refresh();
  }

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">Navigation &amp; footer</h1>
        <p className="text-sm text-[#4a5c68]">
          Each menu location is managed separately. Links to unapproved or draft pages are also hidden automatically on the public website.
        </p>
      </div>

      {contentSource === "file" ? (
        <div role="alert" className="rounded border border-[#b45309] bg-[#fffbeb] px-3.5 py-2.5 text-xs text-[#78350f]">
          <strong>Warning:</strong> <code>CONTENT_SOURCE</code> is currently <code>file</code>. Changes here save to PostgreSQL, but the public Header and Footer keep displaying static defaults until you set <code>CONTENT_SOURCE=db</code> in <code>.env.local</code> and restart the server.
        </div>
      ) : null}

      {msg ? <p className="rounded border border-[#0f6e4c] bg-[#f1faf6] px-3 py-2 text-xs text-[#0f6e4c]">{msg}</p> : null}
      {err ? <p role="alert" className="rounded border border-[#a8231b] bg-[#fdf3f2] px-3 py-2 text-xs text-[#a8231b]">{err}</p> : null}

      {canEdit ? (
        <form onSubmit={addItem} className="grid grid-cols-1 gap-3 rounded-md border border-[#d4dee3] bg-white p-4 sm:grid-cols-2 xl:grid-cols-4">
          <select aria-label="Menu location" className="input !min-h-10 !text-xs" value={newLocation} onChange={(e) => setNewLocation(e.target.value)}>
            {LOCATION_META.map((m) => (
              <option key={m.key} value={m.key}>{m.title}</option>
            ))}
          </select>
          <input required placeholder="Label (e.g. Case studies)" className="input !min-h-10 !text-xs" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
          <input required placeholder="/path (e.g. /about)" className="input !min-h-10 font-mono !text-xs" value={newHref} onChange={(e) => setNewHref(e.target.value)} />
          <button type="submit" disabled={busyId === "create"} className="btn btn-primary !min-h-10 w-full !text-xs">
            {busyId === "create" ? "Adding..." : "Add link"}
          </button>
        </form>
      ) : null}

      <div className="space-y-5">
        {LOCATION_META.map((meta) => {
          const groupItems = items
            .filter((i) => i.location === meta.key)
            .sort((a, b) => a.sortOrder - b.sortOrder);

          return (
            <section key={meta.key} className="rounded-md border border-[#d4dee3] bg-white">
              <div className="border-b border-[#d4dee3] px-4 py-3">
                <h2 className="text-sm font-semibold text-[#0b1b26]">{meta.title} ({groupItems.length})</h2>
                <p className="mt-0.5 text-xs text-[#4a5c68]">{meta.hint}</p>
              </div>

              {groupItems.length === 0 ? (
                <p className="px-4 py-4 text-xs text-[#4a5c68]">No links in this section.</p>
              ) : (
                <>
                  {/* Mobile cards */}
                  <div className="divide-y divide-[#d4dee3] md:hidden">
                    {groupItems.map((i) => {
                      const multi = countLocationsForHref(i.href) > 1;
                      return (
                        <div key={i.id} className="space-y-2 p-3.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-[#0b1b26]">{i.label}</span>
                            <span className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${i.isVisible ? "border-[#0f6e4c] text-[#0f6e4c]" : "border-[#a8231b] text-[#a8231b]"}`}>
                              {i.isVisible ? "Visible" : "Hidden"}
                            </span>
                          </div>
                          <p className="break-all font-mono text-[#00647d]">{i.href}</p>
                          {canEdit ? (
                            <div className="flex flex-wrap gap-2 pt-0.5">
                              <button
                                type="button"
                                disabled={busyId !== null}
                                onClick={() => toggleVisibility(i, false)}
                                className="cursor-pointer rounded border border-[#00647d] px-2.5 py-1 text-[11px] font-medium text-[#00647d]"
                              >
                                {busyId === i.id ? "Saving..." : i.isVisible ? "Hide here" : "Show here"}
                              </button>
                              {multi ? (
                                <button
                                  type="button"
                                  disabled={busyId !== null}
                                  onClick={() => toggleVisibility(i, true)}
                                  className="cursor-pointer rounded border border-[#6b7f8c] px-2.5 py-1 text-[11px] text-[#4a5c68]"
                                >
                                  {busyId === `${i.id}:all` ? "Saving..." : i.isVisible ? "Hide everywhere" : "Show everywhere"}
                                </button>
                              ) : null}
                              <button
                                type="button"
                                disabled={busyId !== null}
                                onClick={() => removeItem(i)}
                                className="cursor-pointer px-1 text-[11px] text-[#a8231b] underline"
                              >
                                Delete
                              </button>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]">
                          <th className="px-4 py-2">Label</th>
                          <th className="px-4 py-2">Href</th>
                          <th className="px-4 py-2">Status</th>
                          <th className="px-4 py-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {groupItems.map((i) => {
                          const multi = countLocationsForHref(i.href) > 1;
                          return (
                            <tr key={i.id} className="border-b border-[#d4dee3] last:border-b-0">
                              <td className="px-4 py-2.5 font-medium">{i.label}</td>
                              <td className="px-4 py-2.5 font-mono text-[#00647d]">{i.href}</td>
                              <td className="px-4 py-2.5">
                                <span className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${i.isVisible ? "border-[#0f6e4c] text-[#0f6e4c]" : "border-[#a8231b] text-[#a8231b]"}`}>
                                  {i.isVisible ? "Visible" : "Hidden"}
                                </span>
                              </td>
                              <td className="space-x-3 whitespace-nowrap px-4 py-2.5 text-right">
                                {canEdit ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busyId !== null}
                                      onClick={() => toggleVisibility(i, false)}
                                      className="cursor-pointer font-semibold text-[#00647d] underline disabled:opacity-50"
                                    >
                                      {busyId === i.id ? "Saving..." : i.isVisible ? "Hide" : "Show"}
                                    </button>
                                    {multi ? (
                                      <button
                                        type="button"
                                        disabled={busyId !== null}
                                        onClick={() => toggleVisibility(i, true)}
                                        className="cursor-pointer text-[#4a5c68] underline disabled:opacity-50"
                                      >
                                        {busyId === `${i.id}:all` ? "Saving..." : i.isVisible ? "Hide all" : "Show all"}
                                      </button>
                                    ) : null}
                                    <button
                                      type="button"
                                      disabled={busyId !== null}
                                      onClick={() => removeItem(i)}
                                      className="cursor-pointer text-[#a8231b] underline disabled:opacity-50"
                                    >
                                      Delete
                                    </button>
                                  </>
                                ) : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
