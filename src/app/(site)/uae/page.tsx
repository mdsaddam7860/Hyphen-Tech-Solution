import { notFound } from "next/navigation";
import { EntryPage } from "@/components/ui/entry-page";
import { getEntry } from "@/lib/content";
import { metadataFor } from "@/lib/seo";
import { getPublicSiteConfig } from "@/server/content/provider";

export async function generateMetadata() {
  const [entry, cfg] = await Promise.all([getEntry("/uae"), getPublicSiteConfig()]);
  return metadataFor(entry, cfg);
}

export default async function Page() {
  const entry = await getEntry("/uae");
  if (!entry) notFound();
  return <EntryPage entry={entry} />;
}
