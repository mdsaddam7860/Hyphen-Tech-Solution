import type { Metadata } from "next";
import { site } from "@/content/site";
import type { PublicEntryDTO, SitePublicConfig } from "@/server/content/types";

export function metadataFor(entry: PublicEntryDTO | undefined, cfg: SitePublicConfig = { ...site, countries: [], consentTextVersion: "" }): Metadata {
  if (!entry) return {};
  const { title, description, noindex } = entry.seo;
  const canonical = entry.canonicalOverride || entry.path;
  const ogTitle = entry.ogTitle || title;
  const ogDescription = entry.ogDescription || description;
  const ogImage = entry.ogImageUrl || "/opengraph-image";
  return {
    title: entry.path === "/" ? { absolute: `${title} | ${cfg.name}` } : title,
    description,
    alternates: { canonical },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: entry.path,
      siteName: cfg.name,
      type: entry.kind === "article" ? "article" : "website",
      images: [ogImage],
    },
    robots: noindex || !cfg.indexable ? { index: false, follow: false } : undefined,
  };
}

const abs = (path: string, baseUrl: string) => `${baseUrl}${path === "/" ? "" : path}`;

export const organizationSchema = (cfg: Pick<SitePublicConfig, "url" | "name" | "email" | "phones"> = site) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${cfg.url}/#org`,
      name: cfg.name,
      url: cfg.url,
      email: cfg.email,
      telephone: cfg.phones.map((p) => p.display),
      logo: abs("/brand/hyphen-logo.png", cfg.url),
    },
    { "@type": "WebSite", name: cfg.name, url: cfg.url, publisher: { "@id": `${cfg.url}/#org` } },
  ],
});

export const breadcrumbSchema = (crumbs: { name: string; path: string }[], baseUrl = site.url) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: abs(c.path, baseUrl) })),
});

export function entrySchema(entry: PublicEntryDTO, baseUrl = site.url) {
  if (entry.jsonLdOverride) {
    return entry.jsonLdOverride;
  }
  const base = { "@context": "https://schema.org", name: entry.title, description: entry.seo.description, url: abs(entry.path, baseUrl) };
  const provider = { "@id": `${baseUrl}/#org` };
  switch (entry.kind) {
    case "service":
    case "integration":
    case "platform":
      return { ...base, "@type": "Service", provider, areaServed: ["IN", "AE"] };
    case "article":
      return { ...base, "@type": "BlogPosting", headline: entry.title, dateModified: entry.updatedAt, publisher: provider };
    case "case-study":
      return { ...base, "@type": "Article", headline: entry.title, publisher: provider };
    default:
      return { ...base, "@type": entry.path === "/contact" ? "ContactPage" : "WebPage" };
  }
}
