import {
  getPublicCategories,
  getPublicListedServices,
  getPublicNavLinks,
  getPublicServiceGroups,
} from "@/server/content/provider";
import type { NavGroupDTO, NavLinkDTO } from "@/server/content/types";

export type NavLink = NavLinkDTO;
export type NavGroup = NavGroupDTO;

export async function serviceGroups(): Promise<NavGroup[]> {
  return getPublicServiceGroups();
}

export async function primaryNav(): Promise<NavLink[]> {
  return getPublicNavLinks("HEADER_PRIMARY");
}

export async function mobileExtra(): Promise<NavLink[]> {
  return getPublicNavLinks("MOBILE_EXTRA");
}

export async function footerColumns(): Promise<NavGroup[]> {
  const [cats, listed, svcStatic, company, markets] = await Promise.all([
    getPublicCategories(),
    getPublicListedServices(),
    getPublicNavLinks("FOOTER_SERVICES"),
    getPublicNavLinks("FOOTER_COMPANY"),
    getPublicNavLinks("FOOTER_MARKETS"),
  ]);

  const catLinks: NavLink[] = cats
    .filter((c) => listed.some((r) => r.category === c.id))
    .map((c) => ({ href: `/services#${c.id}`, label: c.title }));

  // Preserve original footer Services ordering: All services, categories, specific live links
  const allServicesLink = svcStatic.filter((l) => l.href === "/services");
  const trailingServices = svcStatic.filter((l) => l.href !== "/services");

  const columns: NavGroup[] = [
    { title: "Services", links: [...allServicesLink, ...catLinks, ...trailingServices] },
    { title: "Company", links: company },
    { title: "Markets", links: markets },
  ];
  return columns.filter((c) => c.links.length > 0);
}

export async function legalNav(): Promise<NavLink[]> {
  return getPublicNavLinks("FOOTER_LEGAL");
}
