"use client";

import { useState } from "react";
import type { AnalyticsAdminConfig } from "@/server/analytics/config";
import { adminFetch } from "./api-client";

type SettingRow = { key: string; valueJson: unknown; isSecret: boolean; configured: boolean; description: string | null };

export function SettingsClient({
  initial,
  canWriteSite,
  analyticsConfig,
}: {
  initial: SettingRow[];
  canWriteSite: boolean;
  analyticsConfig?: AnalyticsAdminConfig;
}) {
  const [settings] = useState(initial.filter((s) => !s.isSecret));
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [savingAnalytics, setSavingAnalytics] = useState(false);

  const [ga4Id, setGa4Id] = useState(analyticsConfig?.ga4MeasurementId ?? "");
  const [pixelId, setPixelId] = useState(analyticsConfig?.metaPixelId ?? "");
  const [analyticsEnabled, setAnalyticsEnabled] = useState(analyticsConfig?.analyticsEnabled ?? false);
  const [marketingEnabled, setMarketingEnabled] = useState(analyticsConfig?.marketingEnabled ?? false);
  const [consentVersion, setConsentVersion] = useState(analyticsConfig?.consentVersion ?? "2026-12-30");

  async function save(key: string, rawText: string) {
    setMsg(""); setErr("");
    let parsed: unknown = rawText;
    try { parsed = JSON.parse(rawText); } catch { parsed = rawText; }
    const r = await adminFetch("/api/admin/settings", { method: "PATCH", body: JSON.stringify({ key, valueJson: parsed }) });
    if (r.ok) setMsg(`Saved ${key} and invalidated site cache.`);
    else setErr(r.error || "Save failed.");
  }

  async function saveAnalytics(e: React.FormEvent) {
    e.preventDefault();
    setMsg(""); setErr(""); setSavingAnalytics(true);
    const updates: [string, unknown, string][] = [
      ["analytics.ga4_measurement_id", ga4Id.trim(), "GA4 Measurement ID (non-secret)"],
      ["analytics.meta_pixel_id", pixelId.trim(), "Meta Pixel ID (non-secret)"],
      ["analytics.analytics_enabled", Boolean(ga4Id.trim()) && analyticsEnabled, "Consent-gated GA4 toggle"],
      ["analytics.marketing_enabled", Boolean(pixelId.trim()) && marketingEnabled, "Consent-gated Meta Pixel toggle"],
      ["analytics.consent_version", consentVersion.trim() || "2026-12-30", "Cookie consent policy version"],
    ];
    for (const [key, valueJson, description] of updates) {
      const r = await adminFetch("/api/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ key, valueJson, description }),
      });
      if (!r.ok) {
        setSavingAnalytics(false);
        setErr(r.error || `Failed saving ${key}.`);
        return;
      }
    }
    setSavingAnalytics(false);
    setMsg("Saved Analytics & Consent settings. Optional scripts remain gated by visitor consent.");
  }

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">Site settings</h1>
        <p className="text-sm text-[#4a5c68]">Non-secret configuration values only. Secrets and CAPI tokens are never displayed here.</p>
      </div>

      <section className="space-y-4 rounded-md border border-[#d4dee3] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d4dee3] pb-3">
          <div>
            <h2 className="text-base font-semibold text-[#0b1b26]">Analytics &amp; consent configuration</h2>
            <p className="text-xs text-[#4a5c68]">Tracking IDs are non-secret config. Scripts only load when enabled AND the visitor grants the matching consent category.</p>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-[11px]">
            <span className="rounded border border-[#d4dee3] bg-[#f4f7f8] px-2 py-0.5">
              GA4: {ga4Id.trim() && analyticsEnabled ? "Enabled (consent-gated)" : "Inactive"}
            </span>
            <span className="rounded border border-[#d4dee3] bg-[#f4f7f8] px-2 py-0.5">
              Meta Pixel: {pixelId.trim() && marketingEnabled ? "Enabled (consent-gated)" : "Inactive"}
            </span>
          </div>
        </div>

        <form onSubmit={saveAnalytics} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="field">
              <label htmlFor="ga4-id">GA4 Measurement ID</label>
              <input id="ga4-id" disabled={!canWriteSite} placeholder="G-XXXXXXXXXX" className="input !min-h-10 font-mono !text-xs" value={ga4Id} onChange={(e) => setGa4Id(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="pixel-id">Meta Pixel ID</label>
              <input id="pixel-id" disabled={!canWriteSite} placeholder="123456789012345" className="input !min-h-10 font-mono !text-xs" value={pixelId} onChange={(e) => setPixelId(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="consent-ver">Consent policy version</label>
              <input id="consent-ver" disabled={!canWriteSite} className="input !min-h-10 font-mono !text-xs" value={consentVersion} onChange={(e) => setConsentVersion(e.target.value)} />
            </div>
          </div>

          <div className="flex flex-wrap gap-6">
            <label className="flex cursor-pointer items-center gap-2 font-medium">
              <input type="checkbox" disabled={!canWriteSite} checked={analyticsEnabled} onChange={(e) => setAnalyticsEnabled(e.target.checked)} />
              Enable GA4 (requires analytics consent)
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-medium">
              <input type="checkbox" disabled={!canWriteSite} checked={marketingEnabled} onChange={(e) => setMarketingEnabled(e.target.checked)} />
              Enable Meta Pixel (requires marketing consent)
            </label>
          </div>

          {canWriteSite ? (
            <button type="submit" disabled={savingAnalytics} className="btn btn-primary !min-h-10 !text-xs">
              {savingAnalytics ? "Saving..." : "Save analytics & consent"}
            </button>
          ) : null}
        </form>
      </section>

      {msg ? <p className="rounded border border-[#0f6e4c] bg-[#f1faf6] px-3 py-2 text-xs text-[#0f6e4c]">{msg}</p> : null}
      {err ? <p role="alert" className="rounded border border-[#a8231b] bg-[#fdf3f2] px-3 py-2 text-xs text-[#a8231b]">{err}</p> : null}
      <div className="space-y-3">
        {settings.map((s) => (
          <SettingRowEditor key={s.key} row={s} canWrite={canWriteSite} onSave={save} />
        ))}
      </div>
    </div>
  );
}

function SettingRowEditor({ row, canWrite, onSave }: { row: SettingRow; canWrite: boolean; onSave: (k: string, v: string) => void }) {
  const [val, setVal] = useState(typeof row.valueJson === "string" ? row.valueJson : JSON.stringify(row.valueJson));
  return (
    <div className="grid grid-cols-1 gap-2.5 rounded-md border border-[#d4dee3] bg-white p-4 md:grid-cols-[minmax(0,220px)_minmax(0,1fr)_auto] md:items-center md:gap-3">
      <div className="break-all font-mono text-xs font-semibold text-[#0b1b26]">{row.key}</div>
      <input disabled={!canWrite} className="input !min-h-9 min-w-0 font-mono !text-xs" value={val} onChange={(e) => setVal(e.target.value)} />
      {canWrite ? <button type="button" onClick={() => onSave(row.key, val)} className="btn btn-secondary !min-h-9 w-full !text-xs md:w-auto">Save</button> : null}
    </div>
  );
}
