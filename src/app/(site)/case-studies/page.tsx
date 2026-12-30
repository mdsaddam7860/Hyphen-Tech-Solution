import { notFound } from "next/navigation";
import { Card, CardGrid } from "@/components/ui/card";
import { Hub } from "@/components/ui/hub";
import { getEntries, getEntry } from "@/lib/content";
import { metadataFor } from "@/lib/seo";
import { getPublicSiteConfig } from "@/server/content/provider";

export async function generateMetadata() {
  const [entry, cfg] = await Promise.all([getEntry("/case-studies"), getPublicSiteConfig()]);
  return metadataFor(entry, cfg);
}

export default async function Listing() {
  const [entry, items] = await Promise.all([getEntry("/case-studies"), getEntries("case-study")]);
  if (!entry) notFound();
  return (
    <Hub entry={entry}>
      <CardGrid>{items.map((e) => <Card key={e.path} level="h2" title={e.title} text={e.summary} href={e.path} cta={`Read: ${e.label}`} />)}</CardGrid>
    </Hub>
  );
}
