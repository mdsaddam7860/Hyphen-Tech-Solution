import type { MetadataRoute } from "next";
import { getPublicSiteConfig } from "@/server/content/provider";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const cfg = await getPublicSiteConfig();
  if (!cfg.indexable) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] }, sitemap: `${cfg.url}/sitemap.xml` };
}
