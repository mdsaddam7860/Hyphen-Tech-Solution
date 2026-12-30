import { notFound } from "next/navigation";
import { ContactForm } from "@/components/forms/contact-form";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { JsonLd } from "@/components/ui/json-ld";
import { getCountries, serviceOptions, systemOptions } from "@/content/enquiry";
import { getCrumbs, getEntry, isLivePath } from "@/lib/content";
import { enquiryFormEnabled } from "@/lib/leads/enabled";
import { renderStamp } from "@/lib/leads/spam";
import { entrySchema, metadataFor } from "@/lib/seo";
import { getPublicSiteConfig } from "@/server/content/provider";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const [entry, cfg] = await Promise.all([getEntry("/contact"), getPublicSiteConfig()]);
  return metadataFor(entry, cfg);
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Contact({ searchParams }: Props) {
  const [entry, query, options, systems, countries, enabled, privacyLive, cfg] = await Promise.all([
    getEntry("/contact"),
    searchParams,
    serviceOptions(),
    systemOptions(),
    getCountries(),
    enquiryFormEnabled(),
    isLivePath("/privacy-policy"),
    getPublicSiteConfig(),
  ]);
  if (!entry) notFound();
  const crumbs = await getCrumbs(entry);
  const one = (k: string) => (typeof query[k] === "string" ? (query[k] as string).slice(0, 200) : "");

  const services = Object.entries(options).map(([value, o]) => ({ value, label: o.label }));
  const service = services.some((s) => s.value === one("service")) ? one("service") : "";
  const renderedAt = renderStamp();

  const initial = {
    attempt: 0,
    errors: {},
    values: { name: "", email: "", company: "", country: "", service, message: "", phone: "", systems: options[service]?.systems ?? [], consent: false },
  };

  return (
    <div className="bg-paper">
      <div className="wrap py-10">
        <Breadcrumbs crumbs={crumbs} />
        <div className="mt-4 grid items-start gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,600px)] lg:grid-rows-[auto_1fr]">
          <div>
            <h1 className="mb-2">{entry.title}</h1>
            <p className="text-[1.1875rem]">{entry.summary}</p>
          </div>
          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <noscript><p className="mb-4">If the form does not work, email {cfg.email}, call us or message us on WhatsApp.</p></noscript>
            <ContactForm
              key={service}
              enabled={enabled}
              privacyHref={privacyLive ? "/privacy-policy" : undefined}
              phones={cfg.phones}
              initial={initial}
              services={services}
              systems={systems}
              countries={countries}
              email={cfg.email}
              whatsapp={cfg.whatsapp}
              hidden={{ rendered_at: renderedAt, source_page: "/contact", utm_source: one("utm_source"), utm_medium: one("utm_medium"), utm_campaign: one("utm_campaign") }}
            />
          </div>
          <div className="flex flex-col items-start gap-3">
            <h2 className="text-[1.375rem]">What happens next</h2>
            <ol className="list-decimal pl-6"><li>We read your message and reply by email.</li><li>A call to go through the systems and data.</li><li>A written approach, if we are a fit.</li></ol>
            <h2 className="mt-4 text-[1.375rem]">Other ways to reach us</h2>
            <ul>
              <li><a className="tap" href={cfg.whatsapp} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a></li>
              <li><a className="tap" href={`mailto:${cfg.email}`}>{cfg.email}</a></li>
              {cfg.phones.map((p) => <li key={p.href}><a className="tap" href={p.href}>{p.display}</a></li>)}
              {cfg.bookingUrl ? <li><a className="tap" href={cfg.bookingUrl} target="_blank" rel="noopener noreferrer">Pick a time</a></li> : null}
            </ul>
            <p className="text-sm text-muted">Please do not send passwords or customer data.</p>
          </div>
        </div>
      </div>
      <JsonLd data={entrySchema(entry, cfg.url)} />
    </div>
  );
}
