import { notFound } from "next/navigation";
import { Blocks } from "@/components/ui/blocks";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { getCrumbs, getEntry } from "@/lib/content";
import { metadataFor } from "@/lib/seo";
import { getPublicSiteConfig } from "@/server/content/provider";

type Props = { params: Promise<{ legal: string }> };

export const dynamic = "force-dynamic";

export const dynamicParams = true;

export async function generateMetadata({ params }: Props) {
  const [{ legal }, cfg] = await Promise.all([params, getPublicSiteConfig()]);
  return metadataFor(await getEntry(`/${legal}`), cfg);
}

export default async function LegalPage({ params }: Props) {
  const { legal } = await params;
  const entry = await getEntry(`/${legal}`);
  if (!entry) notFound();

  const isLegal = entry.kind === "legal";
  // Keep draft legal pages visible with their warning banner, while blocking unpublished non-legal entries
  if (!isLegal && entry.status === "draft") notFound();

  const crumbs = await getCrumbs(entry);
  return (
    <>
      <div className="wrap flex flex-col gap-4 pt-10">
        <Breadcrumbs crumbs={crumbs} />
        <h1>{entry.title}</h1>
        {isLegal ? (
          entry.status === "draft" ? (
            <p className="rounded border-2 border-line-strong p-4">
              Draft: this text is awaiting legal review and company details. It
              is not yet in force. Last edited {entry.updatedAt}.
            </p>
          ) : (
            <p className="text-sm text-muted">
              Last updated {entry.updatedAt}.
            </p>
          )
        ) : null}
      </div>
      <Blocks blocks={entry.blocks} />
    </>
  );
}
