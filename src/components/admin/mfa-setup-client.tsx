"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminFetch } from "./api-client";

export function MfaSetupClient() {
  const router = useRouter();
  const [setup, setSetup] = useState<{ secret: string; qrDataUrl: string; backupCodes: string[] } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function startSetup() {
    setBusy(true);
    setError("");
    const res = await adminFetch<{ secret: string; qrDataUrl: string; backupCodes: string[] }>("/api/admin/auth/mfa/setup", { method: "POST" });
    setBusy(false);
    if (!res.ok) {
      setError(res.error || "Could not start MFA setup.");
      return;
    }
    setSetup(res.data);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await adminFetch("/api/admin/auth/mfa/verify", {
      method: "POST",
      body: JSON.stringify({ code }),
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error || "Verification failed.");
      return;
    }
    router.push("/admin");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-md border border-[#d4dee3] bg-white p-5 sm:p-8">
        <Image src="/brand/hyphen-logo.png" alt="Hyphen Tech Solution" width={627} height={127} className="h-auto w-[160px]" />
        <h1 className="mt-5 text-xl font-semibold text-[#0b1b26]">Set up two-step sign-in</h1>
        <p className="mt-1 text-sm text-[#4a5c68]">Two-step authenticator verification is mandatory for Admin and Super Admin accounts before accessing the Admin Console.</p>

        {error ? <div role="alert" className="mt-4 rounded border border-[#a8231b] bg-[#fdf3f2] px-3 py-2 text-sm text-[#a8231b]">{error}</div> : null}

        {!setup ? (
          <button type="button" onClick={startSetup} disabled={busy} className="btn btn-primary mt-6 w-full">
            {busy ? "Generating secret..." : "Generate authenticator QR code"}
          </button>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="flex flex-col items-center rounded border border-[#d4dee3] bg-[#f4f7f8] p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={setup.qrDataUrl} alt="TOTP QR code" className="h-44 w-44" />
              <p className="mt-2 break-all text-center font-mono text-xs text-[#1b2b36]">{setup.secret}</p>
            </div>
            <div className="rounded border border-[#d4dee3] p-3 text-xs">
              <p className="font-semibold">Save these single-use backup codes in a password manager:</p>
              <div className="mt-2 grid grid-cols-2 gap-1 font-mono text-[#1b2b36]">
                {setup.backupCodes.map((c) => <span key={c}>{c}</span>)}
              </div>
            </div>
            <form onSubmit={verify} className="space-y-3">
              <div className="field">
                <label htmlFor="mfa-code">Enter 6-digit code from your authenticator app</label>
                <input id="mfa-code" type="text" required value={code} onChange={(e) => setCode(e.target.value)} className="input font-mono" placeholder="123456" />
              </div>
              <button type="submit" disabled={busy} className="btn btn-primary w-full">
                {busy ? "Verifying..." : "Enable two-step sign-in"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
