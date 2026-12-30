import { notFound } from "next/navigation";
import { EntryPage } from "@/components/ui/entry-page";
import { getEntry } from "@/lib/content";
import { metadataFor } from "@/lib/seo";
import { getPublicSiteConfig } from "@/server/content/provider";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";
export const dynamicParams = true;

export async function generateMetadata({ params }: Props) {
  const [{ slug }, cfg] = await Promise.all([params, getPublicSiteConfig()]);
  return metadataFor(await getEntry(`/case-studies/${slug}`), cfg);
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const entry = await getEntry(`/case-studies/${slug}`);
  if (!entry) notFound();
  return <EntryPage entry={entry} />;
}
