import { MfaSetupClient } from "@/components/admin/mfa-setup-client";
import { requireMfaSetupPageAuth } from "@/server/auth/authorize";

export const dynamic = "force-dynamic";

export default async function MfaSetupPage() {
  await requireMfaSetupPageAuth();
  return <MfaSetupClient />;
}
