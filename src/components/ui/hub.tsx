import { getCrumbs } from "@/lib/content";
import { entrySchema } from "@/lib/seo";
import { getPublicSiteConfig } from "@/server/content/provider";
import type { PublicEntryDTO } from "@/server/content/types";
import { CtaBand } from "./cta-band";
import { JsonLd } from "./json-ld";
import { PageHero } from "./page-hero";

export async function Hub({ entry, children }: { entry: PublicEntryDTO; children: React.ReactNode }) {
  const [crumbs, cfg] = await Promise.all([getCrumbs(entry), getPublicSiteConfig()]);
  return (
    <>
      <PageHero title={entry.title} summary={entry.summary} crumbs={crumbs} />
      <div className="wrap section flex flex-col gap-12">{children}</div>
      <CtaBand />
      <JsonLd data={entrySchema(entry, cfg.url)} />
    </>
  );
}
