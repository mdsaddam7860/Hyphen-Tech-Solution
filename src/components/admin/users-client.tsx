"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { adminFetch } from "./api-client";

type UserRow = {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  totpEnabled: boolean;
  lastSeenAt: string | null;
  deletedAt: string | null;
};

type InviteRow = {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
};

const ROLE_OPTIONS = [
  { value: "EDITOR", label: "Editor" },
  { value: "SEO_MANAGER", label: "SEO Manager" },
  { value: "ADMIN", label: "Admin" },
  { value: "SUPER_ADMIN", label: "Super Admin" },
];

export function UsersClient({
  initial,
  initialInvites = [],
  currentUserId,
  canManage = true,
}: {
  initial: UserRow[];
  initialInvites?: InviteRow[];
  currentUserId: string;
  canManage?: boolean;
}) {
  const router = useRouter();
  const [users, setUsers] = useState<UserRow[]>(initial);
  const [invites, setInvites] = useState<InviteRow[]>(initialInvites);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("EDITOR");
  const [inviteLink, setInviteLink] = useState("");
  const [pendingRoles, setPendingRoles] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function onInvite(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    setInviteLink("");
    setBusyId("invite");
    const r = await adminFetch<{ invite?: InviteRow; invitePath?: string }>("/api/admin/users", {
      method: "POST",
      body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
    });
    setBusyId(null);
    if (r.ok && r.data.invitePath) {
      setInviteLink(`${window.location.origin}${r.data.invitePath}`);
      if (r.data.invite) {
        setInvites((prev) => [r.data.invite!, ...prev]);
      }
      setInviteEmail("");
      setMsg("Invite created. Share the one-time URL securely.");
      router.refresh();
    } else {
      setErr(r.error || "Invite failed.");
    }
  }

  async function revokeInvite(inv: InviteRow) {
    setErr("");
    setMsg("");
    setBusyId(`inv:${inv.id}`);
    const r = await adminFetch(`/api/admin/users/invites/${inv.id}/revoke`, { method: "POST" });
    setBusyId(null);
    if (!r.ok) {
      setErr(r.error || "Could not revoke invite.");
      return;
    }
    setInvites((prev) => prev.filter((x) => x.id !== inv.id));
    setMsg(`Revoked pending invite for ${inv.email}.`);
    router.refresh();
  }

  async function changeRole(u: UserRow, nextRole: string) {
    if (nextRole === u.role) return;
    setErr("");
    setMsg("");
    setBusyId(`role:${u.id}`);
    const r = await adminFetch<{ user?: UserRow; revokedSessions?: number }>(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      body: JSON.stringify({ role: nextRole }),
    });
    setBusyId(null);
    if (!r.ok || !r.data.user) {
      setErr(r.error || "Could not update role.");
      return;
    }
    setUsers((prev) => prev.map((x) => (x.id === u.id ? r.data.user! : x)));
    setPendingRoles((prev) => {
      const next = { ...prev };
      delete next[u.id];
      return next;
    });
    setMsg(`Updated ${u.email} to ${nextRole}. ${r.data.revokedSessions ?? 0} active session(s) revoked.`);
    router.refresh();
  }

  async function deactivate(u: UserRow) {
    setErr("");
    setMsg("");
    setBusyId(`deact:${u.id}`);
    const r = await adminFetch<{ revokedSessions?: number }>(`/api/admin/users/${u.id}/deactivate`, { method: "POST" });
    setBusyId(null);
    if (!r.ok) {
      setErr(r.error || "Could not deactivate user.");
      return;
    }
    setUsers((prev) =>
      prev.map((x) => (x.id === u.id ? { ...x, isActive: false, deletedAt: new Date().toISOString() } : x)),
    );
    setMsg(`Deactivated ${u.email} and revoked ${r.data.revokedSessions ?? 0} active session(s).`);
    router.refresh();
  }

  async function reactivate(u: UserRow) {
    setErr("");
    setMsg("");
    setBusyId(`react:${u.id}`);
    const r = await adminFetch<{ user?: UserRow }>(`/api/admin/users/${u.id}/reactivate`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    setBusyId(null);
    if (!r.ok || !r.data.user) {
      setErr(r.error || "Could not reactivate user.");
      return;
    }
    setUsers((prev) => prev.map((x) => (x.id === u.id ? r.data.user! : x)));
    setMsg(`Reactivated ${u.email}. Access restored and login lockout cleared.`);
    router.refresh();
  }

  async function revokeSessions(u: UserRow) {
    setErr("");
    setMsg("");
    setBusyId(`rev:${u.id}`);
    const r = await adminFetch<{ revoked?: number }>(`/api/admin/users/${u.id}/revoke-sessions`, { method: "POST" });
    setBusyId(null);
    if (!r.ok) {
      setErr(r.error || "Could not revoke sessions.");
      return;
    }
    setMsg(`Revoked ${r.data.revoked ?? 0} active session(s) for ${u.email}.`);
  }

  const roleRows = [
    ["Create and edit content drafts", "Yes", "Yes", "Yes", "No"],
    ["Publish, unpublish & business approvals", "Yes", "Yes", "No", "No"],
    ["Edit SEO fields", "Yes", "Yes", "Own drafts only", "Yes"],
    ["Manage redirects", "Yes", "Yes", "No", "Yes"],
    ["View and retry enquiries", "Yes", "Yes", "No", "No"],
    ["Manage users & roles", "Yes", "No", "No", "No"],
    ["Integration secrets & health tests", "Yes", "No", "No", "No"],
    ["Mandatory TOTP two-step sign-in", "Required", "Required", "Optional", "Optional"],
  ];

  const isDisabled = (u: UserRow) => !u.isActive || Boolean(u.deletedAt);

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[#0b1b26] sm:text-2xl">Users and roles</h1>
        <p className="text-sm text-[#4a5c68]">
          Invite teammates, grant or change role access, revoke active sessions, or deactivate and reactivate accounts.
        </p>
      </div>

      {msg ? <p className="rounded border border-[#0f6e4c] bg-[#f1faf6] px-3 py-2 text-xs text-[#0f6e4c]">{msg}</p> : null}
      {err ? <p role="alert" className="rounded border border-[#a8231b] bg-[#fdf3f2] px-3 py-2 text-xs text-[#a8231b]">{err}</p> : null}

      {canManage ? (
        <form onSubmit={onInvite} className="grid grid-cols-1 gap-3 rounded-md border border-[#d4dee3] bg-white p-4 sm:grid-cols-2 xl:grid-cols-4">
          {inviteLink ? (
            <p className="break-all rounded border border-[#0f6e4c] bg-[#f1faf6] p-2 font-mono text-xs sm:col-span-2 xl:col-span-4">
              One-time invite URL (share securely): {inviteLink}
            </p>
          ) : null}
          <input type="email" required placeholder="user@hyphentechsolution.com" className="input !min-h-10 !text-xs xl:col-span-2" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
          <select aria-label="Role for new invite" className="input !min-h-10 !text-xs" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <button type="submit" disabled={busyId === "invite"} className="btn btn-primary !min-h-10 w-full !text-xs">
            {busyId === "invite" ? "Inviting..." : "Invite user"}
          </button>
        </form>
      ) : null}

      {/* Mobile user cards */}
      <div className="space-y-3 md:hidden">
        {users.map((u) => {
          const disabled = isDisabled(u);
          const isSelf = u.id === currentUserId;
          const draftRole = pendingRoles[u.id] ?? u.role;
          return (
            <div key={u.id} className="space-y-2.5 rounded-md border border-[#d4dee3] bg-white p-3.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0b1b26]">{u.name}{isSelf ? " (you)" : ""}</p>
                  <p className="break-all font-mono text-[11px] text-[#4a5c68]">{u.email}</p>
                </div>
                <span className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${disabled ? "border-[#a8231b] text-[#a8231b]" : "border-[#0f6e4c] text-[#0f6e4c]"}`}>
                  {disabled ? (u.deletedAt ? "Deactivated" : "Disabled") : "Active"}
                </span>
              </div>

              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#4a5c68]">
                <span>MFA: <strong>{u.totpEnabled ? "On" : "Off"}</strong></span>
                <span>Last seen: <span className="font-mono">{formatDate(u.lastSeenAt)}</span></span>
              </div>

              {canManage && !isSelf ? (
                <div className="space-y-2 border-t border-[#d4dee3] pt-2.5">
                  <div className="flex gap-2">
                    <select
                      aria-label={`Role for ${u.email}`}
                      className="input !min-h-9 flex-1 !text-xs"
                      value={draftRole}
                      onChange={(e) => setPendingRoles((prev) => ({ ...prev, [u.id]: e.target.value }))}
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={draftRole === u.role || busyId !== null}
                      onClick={() => changeRole(u, draftRole)}
                      className="btn btn-secondary !min-h-9 !px-3 !text-xs disabled:opacity-40"
                    >
                      {busyId === `role:${u.id}` ? "Saving..." : "Save role"}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-3 pt-0.5 text-[11px]">
                    {disabled ? (
                      <button type="button" disabled={busyId !== null} onClick={() => reactivate(u)} className="cursor-pointer font-semibold text-[#0f6e4c] underline">
                        {busyId === `react:${u.id}` ? "Reactivating..." : "Reactivate account"}
                      </button>
                    ) : (
                      <>
                        <button type="button" disabled={busyId !== null} onClick={() => revokeSessions(u)} className="cursor-pointer font-medium text-[#00647d] underline">
                          {busyId === `rev:${u.id}` ? "Revoking..." : "Revoke sessions"}
                        </button>
                        <button type="button" disabled={busyId !== null} onClick={() => deactivate(u)} className="cursor-pointer font-medium text-[#a8231b] underline">
                          {busyId === `deact:${u.id}` ? "Deactivating..." : "Deactivate"}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <p className="font-mono text-[11px] text-[#00647d]">{u.role}</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Desktop users table */}
      <div className="hidden overflow-x-auto rounded-md border border-[#d4dee3] bg-white md:block">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]">
              <th className="px-4 py-2.5">Name</th>
              <th className="px-4 py-2.5">Email</th>
              <th className="px-4 py-2.5">Role access</th>
              <th className="px-4 py-2.5">MFA</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Last seen</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const disabled = isDisabled(u);
              const isSelf = u.id === currentUserId;
              const draftRole = pendingRoles[u.id] ?? u.role;
              return (
                <tr key={u.id} className="border-b border-[#d4dee3] last:border-b-0">
                  <td className="px-4 py-2.5 font-medium">{u.name}{isSelf ? <span className="ml-1 text-[10px] text-[#4a5c68]">(you)</span> : null}</td>
                  <td className="px-4 py-2.5 font-mono">{u.email}</td>
                  <td className="px-4 py-2.5">
                    {canManage && !isSelf ? (
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Role for ${u.email}`}
                          className="input !min-h-8 w-36 !py-1 !text-xs font-mono"
                          value={draftRole}
                          onChange={(e) => setPendingRoles((prev) => ({ ...prev, [u.id]: e.target.value }))}
                        >
                          {ROLE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.value}</option>
                          ))}
                        </select>
                        {draftRole !== u.role ? (
                          <button
                            type="button"
                            disabled={busyId !== null}
                            onClick={() => changeRole(u, draftRole)}
                            className="cursor-pointer font-semibold text-[#00647d] underline"
                          >
                            {busyId === `role:${u.id}` ? "Saving..." : "Apply"}
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <span className="font-mono">{u.role}</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">{u.totpEnabled ? "On" : "Off"}</td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${disabled ? "border-[#a8231b] text-[#a8231b]" : "border-[#0f6e4c] text-[#0f6e4c]"}`}>
                      {disabled ? (u.deletedAt ? "Deactivated" : "Disabled") : "Active"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono whitespace-nowrap">{formatDate(u.lastSeenAt)}</td>
                  <td className="space-x-3 whitespace-nowrap px-4 py-2.5 text-right">
                    {canManage && !isSelf ? (
                      disabled ? (
                        <button type="button" disabled={busyId !== null} onClick={() => reactivate(u)} className="cursor-pointer font-semibold text-[#0f6e4c] underline disabled:opacity-50">
                          {busyId === `react:${u.id}` ? "Reactivating..." : "Reactivate"}
                        </button>
                      ) : (
                        <>
                          <button type="button" disabled={busyId !== null} onClick={() => revokeSessions(u)} className="cursor-pointer text-[#00647d] underline disabled:opacity-50">
                            {busyId === `rev:${u.id}` ? "Revoking..." : "Revoke sessions"}
                          </button>
                          <button type="button" disabled={busyId !== null} onClick={() => deactivate(u)} className="cursor-pointer text-[#a8231b] underline disabled:opacity-50">
                            {busyId === `deact:${u.id}` ? "Deactivating..." : "Deactivate"}
                          </button>
                        </>
                      )
                    ) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pending invites */}
      {invites.length > 0 ? (
        <section className="rounded-md border border-[#d4dee3] bg-white">
          <div className="border-b border-[#d4dee3] px-4 py-3">
            <h2 className="text-sm font-semibold">Pending invites ({invites.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]">
                  <th className="px-4 py-2">Email</th>
                  <th className="px-4 py-2">Role</th>
                  <th className="px-4 py-2">Expires</th>
                  <th className="px-4 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {invites.map((inv) => (
                  <tr key={inv.id} className="border-b border-[#d4dee3] last:border-b-0">
                    <td className="px-4 py-2 font-mono">{inv.email}</td>
                    <td className="px-4 py-2 font-mono">{inv.role}</td>
                    <td className="px-4 py-2 font-mono whitespace-nowrap">{formatDateTime(inv.expiresAt)}</td>
                    <td className="px-4 py-2 text-right">
                      {canManage ? (
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => revokeInvite(inv)}
                          className="cursor-pointer text-[#a8231b] underline"
                        >
                          {busyId === `inv:${inv.id}` ? "Revoking..." : "Revoke"}
                        </button>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Role matrix */}
      <section className="overflow-x-auto rounded-md border border-[#d4dee3] bg-white">
        <div className="border-b border-[#d4dee3] px-4 py-3"><h2 className="text-sm font-semibold">What each role can do</h2></div>
        <table className="w-full min-w-[34rem] border-collapse text-left text-xs">
          <thead><tr className="border-b border-[#d4dee3] bg-[#f4f7f8] text-[#4a5c68]"><th className="px-4 py-2">Action</th><th className="px-4 py-2">Super Admin</th><th className="px-4 py-2">Admin</th><th className="px-4 py-2">Editor</th><th className="px-4 py-2">SEO Manager</th></tr></thead>
          <tbody>
            {roleRows.map((row) => (
              <tr key={row[0]} className="border-b border-[#d4dee3] last:border-b-0">
                {row.map((cell, i) => <td key={i} className={`px-4 py-2 ${i === 0 ? "font-medium" : ""}`}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
