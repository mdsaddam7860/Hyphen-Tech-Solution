import type { MetadataRoute } from "next";
import { getEntries } from "@/lib/content";
import { getPublicSiteConfig } from "@/server/content/provider";
import { isPreviewHeldActive } from "@/server/governance/publication-gate";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isPreviewHeldActive()) return [];
  const [entries, cfg] = await Promise.all([getEntries(), getPublicSiteConfig()]);
  return entries
    .filter((e) => !e.seo.noindex && !e.noSitemap)
    .map((e) => ({ url: `${cfg.url}${e.path === "/" ? "" : e.path}`, lastModified: e.updatedAt }));
}
