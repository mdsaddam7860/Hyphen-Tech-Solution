import Link from "next/link";
import { notFound } from "next/navigation";
import { Hub } from "@/components/ui/hub";
import { getEntry, isLivePath } from "@/lib/content";
import { metadataFor } from "@/lib/seo";
import { getPublicIndustries, getPublicSiteConfig } from "@/server/content/provider";

export async function generateMetadata() {
  const [entry, cfg] = await Promise.all([getEntry("/industries"), getPublicSiteConfig()]);
  return metadataFor(entry, cfg);
}

export default async function Industries() {
  const [entry, workflows] = await Promise.all([getEntry("/industries"), getPublicIndustries()]);
  if (!entry) notFound();
  const rows = await Promise.all(
    workflows.map(async (i) => ({ ...i, live: await isLivePath(`/industries/${i.slug}`) })),
  );
  return (
    <Hub entry={entry}>
      {rows.map((i) => (
        <section key={i.slug} id={i.slug} className="grid gap-3 border-t border-line pt-6 md:grid-cols-[16rem_1fr]">
          <h2 className="text-2xl">{i.name}</h2>
          <div className="flex max-w-[65ch] flex-col gap-2">
            <p><strong>Typical workflow:</strong> {i.text}</p>
            <p><strong>Data to take care with:</strong> {i.care}</p>
            {i.live ? <Link className="tap" href={`/industries/${i.slug}`}>More on {i.name.toLowerCase()}</Link> : null}
          </div>
        </section>
      ))}
    </Hub>
  );
}
