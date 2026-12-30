import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { requirePageAuth } from "@/server/auth/authorize";
import { listPermissionsForRole } from "@/server/auth/permissions";

export const metadata: Metadata = {
  title: "Admin Console",
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePageAuth();
  return (
    <AdminShell user={session.user} permissions={listPermissionsForRole(session.user.role)}>
      {children}
    </AdminShell>
  );
}
