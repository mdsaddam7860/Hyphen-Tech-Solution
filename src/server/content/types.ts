import type { Block, ClaimKey, Entry, Faq, Kind } from "@/content/types";

export type CategoryDTO = {
  id: string;
  title: string;
  summary: string;
};

export type ServiceCatalogDTO = {
  id: string;
  category: string;
  slug: string;
  anchor?: string;
  title: string;
  navLabel: string;
  summary: string;
  inDevelopment: boolean;
  show: { nav: boolean; homepage: boolean; sitemap: boolean };
  regions: string[];
};

export type PlatformCatalogDTO = {
  id: string;
  name: string;
  text: string;
  href: string;
};

export type ErpSectorDTO = {
  id: string;
  name: string;
  care: string;
  modules: { id: string; title: string; description: string }[];
};

export type HomeCardDTO = {
  id: string;
  title: string;
  text: string;
  href: string;
  cta: string;
  services: string[];
};

export type IndustryWorkflowDTO = {
  slug: string;
  name: string;
  text: string;
  care: string;
};

export type PublicEntryDTO = Entry & {
  evidence?: "Client project" | "Prior engineering experience" | "Demo build";
  canonicalOverride?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImageUrl?: string | null;
  jsonLdOverride?: Record<string, unknown> | null;
  regionalTarget?: "GLOBAL" | "INDIA" | "UAE";
};

export type SitePublicConfig = {
  name: string;
  tagline: string;
  description: string;
  url: string;
  indexable: boolean;
  email: string;
  phones: { display: string; href: string }[];
  whatsapp: string;
  locations: string[];
  bookingUrl: string;
  toolkitUrl: string;
  countries: string[];
  consentTextVersion: string;
};

export type NavLinkDTO = { href: string; label: string; sub?: boolean; note?: string };
export type NavGroupDTO = { title: string; links: NavLinkDTO[] };

export type { Block, ClaimKey, Entry, Faq, Kind };
