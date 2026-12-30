"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { adminFetch } from "./api-client";

export function InviteForm({ token }: { token: string }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await adminFetch("/api/admin/auth/accept-invite", {
      method: "POST",
      body: JSON.stringify({ token, name, password }),
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error || "Could not accept invite.");
      return;
    }
    setDone(true);
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-md border border-[#d4dee3] bg-white p-5 sm:p-8">
        <Image src="/brand/hyphen-logo.png" alt="Hyphen Tech Solution" width={627} height={127} className="h-auto w-[160px]" />
        <h1 className="mt-5 text-xl font-semibold text-[#0b1b26]">Accept admin invite</h1>
        {done ? (
          <div className="mt-4 space-y-3 text-sm">
            <p className="text-[#0f6e4c]">Account created. You can now sign in.</p>
            <Link href="/admin/login" className="btn btn-primary w-full">Go to sign in</Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-4 space-y-4">
            {error ? <div role="alert" className="rounded border border-[#a8231b] bg-[#fdf3f2] px-3 py-2 text-sm text-[#a8231b]">{error}</div> : null}
            <div className="field">
              <label htmlFor="inv-name">Full name</label>
              <input id="inv-name" required value={name} onChange={(e) => setName(e.target.value)} className="input" />
            </div>
            <div className="field">
              <label htmlFor="inv-pw">Password (12+ chars, upper/lower/number/symbol)</label>
              <input id="inv-pw" type="password" required minLength={12} value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
            </div>
            <button type="submit" disabled={busy} className="btn btn-primary w-full">{busy ? "Creating..." : "Create account"}</button>
          </form>
        )}
      </div>
    </div>
  );
}
