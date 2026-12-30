import Link from "next/link";
import { notFound } from "next/navigation";
import { IntegrationMap } from "@/components/home/integration-map";
import { SyncLog } from "@/components/home/sync-log";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardGrid } from "@/components/ui/card";
import { CtaBand } from "@/components/ui/cta-band";
import { FaqList } from "@/components/ui/faq";
import { JsonLd } from "@/components/ui/json-ld";
import { categoryCards, flows, markets, process as steps, standards, stack } from "@/content/home";
import { getCaseStudies, getEntry, hrefFor, isLivePath } from "@/lib/content";
import { entrySchema, metadataFor } from "@/lib/seo";
import {
  getPublicHomeFaqs,
  getPublicIndustries,
  getPublicSiteConfig,
  getPublicVisiblePlatformKeys,
  isPublicClaimConfirmed,
} from "@/server/content/provider";

export async function generateMetadata() {
  const [entry, cfg] = await Promise.all([getEntry("/"), getPublicSiteConfig()]);
  return metadataFor(entry, cfg);
}

export default async function Home() {
  const [
    homeEntry,
    allStudies,
    cards,
    work,
    platforms,
    visiblePlatformKeys,
    workingTerms,
    toolkitLink,
    industriesLive,
    integrationsLive,
    platformsLive,
    industries,
    stepItems,
    standardItems,
    faqItems,
    cfg,
    uaeLive,
    apiLive,
  ] = await Promise.all([
    getEntry("/"),
    getCaseStudies(),
    categoryCards(),
    flows(),
    stack(),
    getPublicVisiblePlatformKeys(),
    isPublicClaimConfirmed("workingTerms"),
    isPublicClaimConfirmed("toolkitLink"),
    hrefFor("/industries"),
    isLivePath("/integrations"),
    isLivePath("/platforms"),
    getPublicIndustries(),
    steps(),
    standards(),
    getPublicHomeFaqs(),
    getPublicSiteConfig(),
    isLivePath("/uae"),
    isLivePath("/services/api-integration"),
  ]);

  if (!homeEntry) notFound();
  const studies = allStudies.slice(0, 3);
  const named = [["hubspot", "HubSpot"], ["netsuite", "NetSuite"], ["servicem8", "ServiceM8"]]
    .filter(([id]) => visiblePlatformKeys.has(id!))
    .map(([, name]) => name);
  const connects = named.length ? `${named.join(", ")} and the tools around them` : "your CRM, ERP and the tools around them";
  const marketLinks = new Map<string, boolean>([["/uae", uaeLive], ["/services/api-integration", apiLive]]);

  return (
    <>
      <div className="dark-surface">
        <div className="wrap grid items-center gap-14 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:py-24">
          <div className="flex min-w-0 flex-col items-start gap-6">
            <p className="eyebrow text-cyan">— All-in-one digital growth and technology solutions · India and UAE</p>
            <h1 className="!text-[clamp(1.875rem,4vw,3.125rem)] !leading-[1.1]">
              We Integrate Systems.<br />Automate Operations.<br /><span className="text-cyan">Engineer Growth.</span>
            </h1>
            <p className="max-w-[34em] text-[1.1875rem] text-on-dark">Websites, digital marketing, e-commerce and system integration in one place. We connect {connects} so your campaigns, store and back office work together.</p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/contact">Book a consultation</ButtonLink>
              {integrationsLive ? <ButtonLink href="/integrations" variant="secondary">See what we integrate</ButtonLink> : null}
            </div>
            {workingTerms ? (
              <ul className="flex w-full flex-wrap gap-x-6 gap-y-2 border-t border-ink-700 pt-5 text-sm text-on-dark">
                <li>Written quote before work starts</li><li>Milestone-based billing</li><li>Source code handed over</li>
              </ul>
            ) : null}
          </div>
          <IntegrationMap show={(id) => visiblePlatformKeys.has(id)} />
        </div>
      </div>

      {cards.length ? (
        <section className="section" aria-labelledby="services">
          <div className="wrap flex flex-col gap-10">
            <h2 id="services">What we do</h2>
            <CardGrid>{cards.map((c) => <Card key={c.id} accent title={c.title} text={c.text} href={c.href} cta={c.cta} />)}</CardGrid>
          </div>
        </section>
      ) : null}

      {work.length ? (
        <section className="section bg-paper" aria-labelledby="capabilities">
          <div className="wrap flex flex-col gap-10">
            <div className="flex flex-col gap-3">
              <h2 id="capabilities">Integration and automation work</h2>
              <p className="max-w-[40em] text-muted">Each one starts with a field map: what moves, in which direction, and what happens when it fails.</p>
            </div>
            <CardGrid>{work.map((f) => <Card key={f.title} eyebrow={f.route} title={f.title} text={f.text} href={f.href} cta={f.cta} />)}</CardGrid>
            {platforms.length ? <p className="text-sm text-muted">Product names belong to their owners. No partnership is implied.</p> : null}
          </div>
        </section>
      ) : null}

      {platforms.length ? (
        <section aria-label="Platforms we work with" className="border-b border-line">
          <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-7">
            <p className="text-sm font-medium text-muted">We build with</p>
            <ul className="contents font-mono text-muted">{platforms.map((s) => <li key={s}>{s}</li>)}</ul>
            {platformsLive ? <Link className="tap text-[0.9375rem] font-semibold" href="/platforms">All platforms</Link> : null}
          </div>
        </section>
      ) : null}

      <section className="section" aria-labelledby="industries">
        <div className="wrap flex flex-col items-start gap-8">
          <div>
            <h2 id="industries">Where integration problems show up</h2>
            <p className="mt-3 text-muted">Typical workflows by industry. These are not client references.</p>
          </div>
          <ul className="grid w-full gap-x-8 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
            {industries.map((i) => (
              <li key={i.slug} className="border-t border-line py-5"><h3 className="text-[1.1875rem]">{i.name}</h3><p className="text-muted">{i.text}</p></li>
            ))}
          </ul>
          <Link className="tap font-semibold" href={industriesLive}>See industries</Link>
        </div>
      </section>

      <section className="dark-surface section" aria-labelledby="standards">
        <div className="wrap grid gap-14 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col items-start gap-6">
            <h2 id="standards">Built for the day something fails</h2>
            <dl className="flex flex-col gap-5">
              {standardItems.map((s) => <div key={s.title}><dt className="font-semibold">{s.title}</dt><dd className="text-on-dark">{s.text}</dd></div>)}
            </dl>
            {toolkitLink ? <a className="tap font-semibold" href={cfg.toolkitUrl} target="_blank" rel="noopener noreferrer">Read our open-source HubSpot toolkit on npm</a> : null}
          </div>
          <SyncLog />
        </div>
      </section>

      {studies.length ? (
        <section className="section" aria-labelledby="studies">
          <div className="wrap flex flex-col gap-8">
            <h2 id="studies">Project examples</h2>
            <CardGrid>{studies.map((s) => <Card key={s.path} eyebrow={s.evidence} title={s.title} text={s.summary} href={s.path} cta="Read the case study" />)}</CardGrid>
          </div>
        </section>
      ) : null}

      <section className="section" aria-labelledby="process">
        <div className="wrap flex flex-col gap-10">
          <h2 id="process">How a project runs</h2>
          <ol className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))]">
            {stepItems.map((s, i) => (
              <li key={s.title} className="border-t-2 border-ink-900 pt-4">
                <span className="font-mono text-sm text-teal">0{i + 1}</span>
                <h3 className="my-2 text-xl">{s.title}</h3>
                <p className="text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section bg-paper" aria-labelledby="markets">
        <div className="wrap">
          <h2 id="markets" className="sr-only">Where we work</h2>
          <div className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
            {markets.map((m) => (
              <article key={m.name} className="card">
                <h3 className="mb-3 text-2xl">{m.name}</h3>
                <p className="text-muted">{m.text}</p>
                {m.link && marketLinks.get(m.link.href) ? <Link className="tap mt-2 font-semibold" href={m.link.href}>{m.link.label}</Link> : null}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="faqs" className="section scroll-mt-20" aria-labelledby="faq">
        <div className="mx-auto max-w-[800px] px-4 sm:px-8">
          <h2 id="faq" className="mb-6">Questions</h2>
          <FaqList items={faqItems} />
        </div>
      </section>

      <div id="contact" className="scroll-mt-20"><CtaBand heading="What do you want to grow or fix?" text="Tell us your goal and the tools you use today. We will say which service fits and what we would do first." /></div>
      <JsonLd data={entrySchema(homeEntry, cfg.url)} />
    </>
  );
}
