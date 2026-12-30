import { notFound } from "next/navigation";
import { Card, CardGrid } from "@/components/ui/card";
import { Hub } from "@/components/ui/hub";
import { getEntries, getEntry } from "@/lib/content";
import { metadataFor } from "@/lib/seo";
import { getPublicSiteConfig } from "@/server/content/provider";

export async function generateMetadata() {
  const [entry, cfg] = await Promise.all([getEntry("/integrations"), getPublicSiteConfig()]);
  return metadataFor(entry, cfg);
}

export default async function Integrations() {
  const [entry, items] = await Promise.all([getEntry("/integrations"), getEntries("integration")]);
  if (!entry) notFound();
  return (
    <Hub entry={entry}>
      <CardGrid>{items.map((i) => <Card key={i.path} level="h2" eyebrow={i.eyebrow} title={i.label} text={i.summary} href={i.path} cta={`${i.label} integration`} />)}</CardGrid>
      <p className="max-w-[60ch] text-muted">Using a different system? If it has a documented API or export, tell us about it on the contact form.</p>
    </Hub>
  );
}
