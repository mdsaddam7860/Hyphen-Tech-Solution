/** One template for services, platforms, integrations, industries, regions, articles and case studies. */
import { getCrumbs, getRelated } from "@/lib/content";
import { entrySchema } from "@/lib/seo";
import { getPublicSiteConfig } from "@/server/content/provider";
import type { PublicEntryDTO } from "@/server/content/types";
import { Blocks } from "./blocks";
import { Card, CardGrid } from "./card";
import { CtaBand } from "./cta-band";
import { JsonLd } from "./json-ld";
import { PageHero } from "./page-hero";

const bands: Record<string, [string, string]> = {
  "Websites & Software": ["What do you need built?", "Tell us who will use it and what it has to connect to. We will say what we would build and what we would not."],
  "Digital Marketing": ["Which enquiries do you want more of?", "Tell us what you sell, where, and what you can measure today. We do not promise rankings or results."],
  "E-commerce": ["What is slowing your store down?", "Tell us where you sell and what takes the most time. We will say what we would take on."],
};

function ctaFor(entry: PublicEntryDTO) {
  if (entry.inDevelopment) return { heading: "Interested in a pilot?", text: "Tell us the problem. We will say whether a small, agreed pilot makes sense.", label: "Discuss a pilot" };
  const band = bands[entry.eyebrow ?? ""];
  return band ? { heading: band[0], text: band[1] } : {};
}

export async function EntryPage({ entry, note, children }: { entry: PublicEntryDTO; note?: string; children?: React.ReactNode }) {
  const [related, crumbs, cfg] = await Promise.all([getRelated(entry), getCrumbs(entry), getPublicSiteConfig()]);
  const contact = entry.serviceKey ? `/contact?service=${entry.serviceKey}` : "/contact";
  const pilot = entry.inDevelopment;
  return (
    <>
      <PageHero title={entry.title} summary={entry.summary} eyebrow={entry.eyebrow} note={note ?? (pilot ? "In development · pilot enquiries welcome" : undefined)} crumbs={crumbs} cta={{ href: contact, label: pilot ? "Discuss a pilot" : "Book a consultation" }} />
      {children}
      <Blocks blocks={entry.blocks} />
      {related.length ? (
        <section className="section border-t border-line" aria-labelledby="related">
          <div className="wrap flex flex-col gap-6">
            <h2 id="related" className="text-[1.75rem]">Related pages</h2>
            <CardGrid>{related.map((r) => <Card key={r.path} title={r.title} text={r.summary} href={r.path} cta={`Read about ${r.label}`} />)}</CardGrid>
          </div>
        </section>
      ) : null}
      {entry.kind === "integration" || entry.kind === "platform" || entry.productNames ? (
        <p className="wrap pb-8 text-sm text-muted">Product names belong to their owners. No partnership is implied.</p>
      ) : null}
      <CtaBand serviceKey={entry.serviceKey} {...ctaFor(entry)} />
      <JsonLd data={entrySchema(entry, cfg.url)} />
    </>
  );
}
