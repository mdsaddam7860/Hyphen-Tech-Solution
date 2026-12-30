import { mobileExtra, primaryNav, serviceGroups } from "@/lib/nav";
import { getPublicSiteConfig } from "@/server/content/provider";
import { HeaderClient } from "./header-client";

export async function Header() {
  const [groups, primary, extra, cfg] = await Promise.all([
    serviceGroups(),
    primaryNav(),
    mobileExtra(),
    getPublicSiteConfig(),
  ]);
  return <HeaderClient groups={groups} primary={primary} extra={extra} whatsapp={cfg.whatsapp} />;
}
