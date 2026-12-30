import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { getCrumbs, getEntry, isLivePath } from "@/lib/content";
import { metadataFor } from "@/lib/seo";
import { getPublicSiteConfig } from "@/server/content/provider";

export async function generateMetadata() {
  const [entry, cfg] = await Promise.all([getEntry("/contact/thank-you"), getPublicSiteConfig()]);
  return metadataFor(entry, cfg);
}

export default async function ThankYou() {
  const [entry, servicesLive] = await Promise.all([getEntry("/contact/thank-you"), isLivePath("/services")]);
  if (!entry) notFound();
  const crumbs = await getCrumbs(entry);
  return (
    <div className="wrap section flex flex-col items-start gap-4">
      <Breadcrumbs crumbs={crumbs} />
      <h1>{entry.title}</h1>
      <p>{entry.summary}</p>
      <Link className="btn btn-secondary" href={servicesLive ? "/services" : "/"}>{servicesLive ? "Back to services" : "Back to home"}</Link>
    </div>
  );
}
