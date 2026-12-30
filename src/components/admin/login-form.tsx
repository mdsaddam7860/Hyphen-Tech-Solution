"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { adminFetch } from "./api-client";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get("next") || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [mfaStep, setMfaStep] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const res = await adminFetch<{ ok?: boolean; mfaRequired?: boolean; requiresMfaSetup?: boolean; error?: string }>(
      "/api/admin/auth/login",
      {
        method: "POST",
        body: JSON.stringify({ email, password, ...(mfaStep ? { totpCode } : {}) }),
      },
    );
    setBusy(false);

    if (!res.ok) {
      if (res.data.mfaRequired) setMfaStep(true);
      setError(res.error || "Sign in failed.");
      return;
    }
    if (res.data.mfaRequired) {
      setMfaStep(true);
      return;
    }
    if (res.data.requiresMfaSetup) {
      router.push("/admin/mfa-setup");
      return;
    }
    const safeNext = nextPath.startsWith("/admin") && !nextPath.startsWith("//") ? nextPath : "/admin";
    router.push(safeNext);
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-md border border-[#d4dee3] bg-white p-5 sm:p-8">
        <Image src="/brand/hyphen-logo.png" alt="Hyphen Tech Solution" width={627} height={127} className="h-auto w-[170px]" />
        <h1 className="mt-6 text-xl font-semibold text-[#0b1b26]">Admin sign in</h1>
        <p className="mt-1 text-sm text-[#4a5c68]">Internal management console for Hyphen Tech Solution.</p>

        {error ? (
          <div role="alert" className="mt-4 rounded border border-[#a8231b] bg-[#fdf3f2] px-3 py-2 text-sm text-[#a8231b]">
            {error}
          </div>
        ) : null}

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input id="login-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" disabled={mfaStep} />
          </div>
          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input id="login-password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" disabled={mfaStep} />
          </div>
          {mfaStep ? (
            <div className="field">
              <label htmlFor="login-totp">Authenticator or backup code</label>
              <input id="login-totp" type="text" required autoFocus value={totpCode} onChange={(e) => setTotpCode(e.target.value)} placeholder="123456" className="input font-mono" />
            </div>
          ) : null}
          <button type="submit" disabled={busy} className="btn btn-primary w-full">
            {busy ? "Signing in..." : mfaStep ? "Verify code" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
