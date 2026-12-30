import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardGrid } from "@/components/ui/card";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Hub } from "@/components/ui/hub";
import { getEntry } from "@/lib/content";
import { metadataFor } from "@/lib/seo";
import { getPublicCategories, getPublicListedServices, getPublicSiteConfig } from "@/server/content/provider";
import type { CategoryId } from "@/content/registry";

export async function generateMetadata() {
  const [entry, cfg] = await Promise.all([getEntry("/services"), getPublicSiteConfig()]);
  return metadataFor(entry, cfg);
}

export default async function Services() {
  const [entry, cats, listed] = await Promise.all([
    getEntry("/services"),
    getPublicCategories(),
    getPublicListedServices(),
  ]);
  if (!entry) notFound();
  return (
    <Hub entry={entry}>
      {cats.map((c) => {
        const records = listed.filter((r) => r.category === c.id);
        if (!records.length) return null;
        return (
          <section key={c.id} id={c.id} className="flex scroll-mt-20 flex-col items-start gap-5" aria-labelledby={`${c.id}-heading`}>
            <div className="flex items-center gap-3">
              <CategoryIcon id={c.id as CategoryId} />
              <h2 id={`${c.id}-heading`}>{c.title}</h2>
            </div>
            <p className="max-w-[40em] text-muted">{c.summary}</p>
            <div className="w-full">
              <CardGrid>
                {records.map((r) => {
                  const href = `/services/${r.slug}${r.anchor ? `#${r.anchor}` : ""}`;
                  return (
                    <Card
                      key={r.id}
                      accent
                      eyebrow={r.inDevelopment ? "In development" : undefined}
                      title={r.title}
                      text={r.summary}
                      href={href}
                      cta={r.inDevelopment ? `About the ${r.navLabel} pilot` : `About ${r.navLabel}`}
                    />
                  );
                })}
              </CardGrid>
            </div>
            <ButtonLink href="/contact" variant="secondary">Ask about {c.title} services</ButtonLink>
          </section>
        );
      })}
    </Hub>
  );
}
