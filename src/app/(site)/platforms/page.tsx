import { notFound } from "next/navigation";
import { Card, CardGrid } from "@/components/ui/card";
import { Hub } from "@/components/ui/hub";
import { getEntry, hrefFor } from "@/lib/content";
import { metadataFor } from "@/lib/seo";
import { getPublicSiteConfig, getPublicVisiblePlatforms } from "@/server/content/provider";

export async function generateMetadata() {
  const [entry, cfg] = await Promise.all([getEntry("/platforms"), getPublicSiteConfig()]);
  return metadataFor(entry, cfg);
}

export default async function Platforms() {
  const [entry, visible] = await Promise.all([getEntry("/platforms"), getPublicVisiblePlatforms()]);
  if (!entry) notFound();
  const cards = await Promise.all(
    visible.map(async (p) => {
      const href = p.href.startsWith("/contact") ? p.href : await hrefFor(p.href);
      return {
        id: p.id,
        name: p.name,
        text: p.text,
        href,
        cta: href.startsWith("/contact")
          ? `Discuss ${p.name}`
          : href === "/services/web-development"
            ? `Website development with ${p.name}`
            : `How we connect ${p.name}`,
      };
    }),
  );
  return (
    <Hub entry={entry}>
      <CardGrid>{cards.map((p) => <Card key={p.id} level="h2" title={p.name} text={p.text} href={p.href} cta={p.cta} />)}</CardGrid>
      <p className="text-sm text-muted">Product names belong to their owners. No partnership is implied.</p>
    </Hub>
  );
}
