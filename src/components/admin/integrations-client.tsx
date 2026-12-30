"use client";

import { useState } from "react";
import { adminFetch } from "./api-client";

type EnvStatus = {
  siteEnv: string;
  contentSource: string;
  enquiryFormEnabled: boolean;
  resendConfigured: boolean;
  twentyEnabled: boolean;
  twentyConfigured: boolean;
  twentyBaseUrl: string;
  mediaProvider: string;
  s3Configured: boolean;
};

export function IntegrationsClient({ envStatus, canManageSecrets }: { envStatus: EnvStatus; canManageSecrets: boolean }) {
  const [secretKey, setSecretKey] = useState("secret.twenty_api_key");
  const [secretVal, setSecretVal] = useState("");
  const [testResult, setTestResult] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function saveSecret(e: React.FormEvent) {
    e.preventDefault(); setMsg(""); setErr("");
    const r = await adminFetch("/api/admin/settings", {
      method: "PATCH",
      body: JSON.stringify({ key: secretKey, value: secretVal, isSecret: true }),
    });
    if (r.ok) { setSecretVal(""); setMsg(`Encrypted and stored ${secretKey}.`); }
    else setErr(r.error || "Forbidden or invalid.");
  }

  async function test(target: "db" | "resend" | "twenty_crm" | "storage") {
    const r = await adminFetch<{ ok: boolean; status?: string; message: string }>("/api/admin/settings/test-integration", {
      method: "POST",
      body: JSON.stringify({ target }),
    });
    const label = r.data.status || (r.data.ok ? "CONNECTED" : "ISSUE");
    setTestResult(`${target}: ${label} — ${r.data.message ?? r.error}`);
  }

  const twentyBadge = !envStatus.twentyEnabled
    ? "Disabled"
    : envStatus.twentyConfigured
      ? "Enabled (untested)"
      : "Misconfigured";

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">Integrations setup</h1>
        <p className="text-sm text-[#4a5c68]">Secrets are encrypted with AES-256-GCM at rest and never returned to the browser. Only Super Admin may write secrets or run connection tests.</p>
      </div>

      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
        {[
          ["SITE_ENV", envStatus.siteEnv],
          ["CONTENT_SOURCE", envStatus.contentSource],
          ["Resend configured", envStatus.resendConfigured ? "Yes" : "No"],
          ["Twenty CRM", twentyBadge],
          ["Twenty URL", envStatus.twentyBaseUrl],
          ["Media provider", envStatus.mediaProvider],
          ["S3-compatible configured", envStatus.s3Configured ? "Yes" : "No"],
          ["Enquiry form switch", envStatus.enquiryFormEnabled ? "On" : "Off"],
        ].map(([label, val]) => (
          <div key={label} className="rounded-md border border-[#d4dee3] bg-white p-4 text-xs">
            <p className="text-[#4a5c68]">{label}</p>
            <p className="mt-1 break-all font-mono text-sm font-semibold">{val}</p>
          </div>
        ))}
      </div>

      {canManageSecrets ? (
        <>
          <section className="rounded-md border border-[#d4dee3] bg-white p-4">
            <h2 className="text-sm font-semibold">Connection health tests</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {(["db", "resend", "twenty_crm", "storage"] as const).map((t) => (
                <button key={t} type="button" onClick={() => test(t)} className="btn btn-secondary !min-h-9 !text-xs uppercase">
                  {t === "twenty_crm" ? "Twenty CRM" : t}
                </button>
              ))}
            </div>
            {testResult ? <p className="mt-3 break-words font-mono text-xs">{testResult}</p> : null}
          </section>

          <form onSubmit={saveSecret} className="space-y-3 rounded-md border border-[#d4dee3] bg-white p-4">
            <h2 className="text-sm font-semibold">Store encrypted integration secret (AES-256-GCM)</h2>
            {msg ? <p className="text-xs text-[#0f6e4c]">{msg}</p> : null}
            {err ? <p className="text-xs text-[#a8231b]">{err}</p> : null}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <select className="input !min-h-10 font-mono !text-xs" value={secretKey} onChange={(e) => setSecretKey(e.target.value)}>
                <option value="secret.twenty_api_key">secret.twenty_api_key</option>
                <option value="secret.resend_api_key">secret.resend_api_key</option>
                <option value="secret.media_s3_access_key_id">secret.media_s3_access_key_id</option>
                <option value="secret.media_s3_secret_access_key">secret.media_s3_secret_access_key</option>
                <option value="secret.meta_capi_access_token">secret.meta_capi_access_token</option>
              </select>
              <input type="password" required placeholder="Paste new secret value" className="input !min-h-10 font-mono !text-xs md:col-span-2" value={secretVal} onChange={(e) => setSecretVal(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary !min-h-10 w-full !text-xs sm:w-auto">Encrypt &amp; save secret</button>
          </form>
        </>
      ) : (
        <p className="rounded border border-[#d4dee3] bg-white p-4 text-xs text-[#4a5c68]">Read-only view. Integration secrets and tests are restricted to Super Admin.</p>
      )}
    </div>
  );
}
