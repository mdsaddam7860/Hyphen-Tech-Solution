/**
 * Unified content reader supporting CONTENT_SOURCE=file (fallback) and CONTENT_SOURCE=db (PostgreSQL/Prisma).
 * Public responses strictly pass through PublicEntryDTO / PublicationGate; internal approval
 * delivery & evidence data are never selected or serialized here.
 */
import type { Kind } from "@/content/types";
import {
  getPublicCaseStudies,
  getPublicEntries,
  getPublicEntry,
  isPublicPathLive,
} from "@/server/content/provider";
import type { PublicEntryDTO } from "@/server/content/types";

export async function getEntry(path: string): Promise<PublicEntryDTO | undefined> {
  return getPublicEntry(path);
}

export async function getEntries(kind?: Kind): Promise<PublicEntryDTO[]> {
  return getPublicEntries(kind);
}

export async function isLivePath(path: string): Promise<boolean> {
  return isPublicPathLive(path);
}

/** A link to the page if it exists, otherwise to the contact form. Never a 404. */
export async function hrefFor(path: string, serviceKey?: string): Promise<string> {
  if (await isLivePath(path)) return path;
  return serviceKey ? `/contact?service=${serviceKey}` : "/contact";
}

export async function getRelated(entry: PublicEntryDTO): Promise<PublicEntryDTO[]> {
  const paths = entry.related ?? [];
  const results = await Promise.all(paths.map((p) => getEntry(p)));
  return results.filter((item): item is PublicEntryDTO => Boolean(item));
}

export async function getCaseStudies(): Promise<PublicEntryDTO[]> {
  return getPublicCaseStudies();
}

export async function getCrumbs(entry: PublicEntryDTO): Promise<{ name: string; path: string }[]> {
  const trail = [{ name: "Home", path: "/" }];
  const root = `/${entry.path.split("/")[1]}`;
  if (root !== entry.path) {
    const hub = await getEntry(root);
    if (hub) trail.push({ name: hub.label, path: hub.path });
  }
  if (entry.parent) {
    const parent = await getEntry(entry.parent);
    if (parent) trail.push({ name: parent.label, path: parent.path });
  }
  trail.push({ name: entry.label, path: entry.path });
  return trail;
}
