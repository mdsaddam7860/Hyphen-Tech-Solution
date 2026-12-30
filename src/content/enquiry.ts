import { getEntries } from "@/lib/content";
import { getPublicSiteConfig, getPublicVisiblePlatformKeys } from "@/server/content/provider";

export type ServiceOption = { label: string; systems: string[] };

const integrationOptions: [string, string, string[]][] = [
  ["hubspot", "HubSpot integration", ["hubspot"]],
  ["hubspot-netsuite", "HubSpot and NetSuite", ["hubspot", "netsuite"]],
  ["netsuite", "NetSuite integration", ["netsuite"]],
  ["servicem8-hubspot", "ServiceM8 and HubSpot", ["servicem8", "hubspot"]],
];
const platformNames: Record<string, string> = { hubspot: "HubSpot", netsuite: "NetSuite", servicem8: "ServiceM8", zapier: "Zapier" };

export async function systemOptions(): Promise<string[]> {
  const visible = await getPublicVisiblePlatformKeys();
  return [...Object.entries(platformNames).filter(([id]) => visible.has(id)).map(([, name]) => name), "Accounting tool", "Other"];
}

export async function serviceOptions(): Promise<Record<string, ServiceOption>> {
  const [svcEntries, visible] = await Promise.all([getEntries("service"), getPublicVisiblePlatformKeys()]);
  const fromPages = svcEntries.map((e) => {
    const key = e.serviceKey ?? "other";
    const preselect = key === "crm-erp" ? ["hubspot", "netsuite"] : [];
    return [key, { label: e.title, systems: preselect.filter((id) => visible.has(id)).map((id) => platformNames[id]!) }] as const;
  });
  const fromPlatforms = integrationOptions
    .filter(([, , ids]) => ids.every((id) => visible.has(id)))
    .map(([key, label, ids]) => [key, { label, systems: ids.map((id) => platformNames[id]!) }] as const);
  return Object.fromEntries([...fromPages, ...fromPlatforms, ["other", { label: "Something else", systems: [] }]]);
}

export async function getCountries(): Promise<string[]> {
  return (await getPublicSiteConfig()).countries;
}

export async function getConsentTextVersion(): Promise<string> {
  return (await getPublicSiteConfig()).consentTextVersion;
}

export const countries = ["India", "United Arab Emirates", "Other"];
export const consentTextVersion = "2026-12-29";
