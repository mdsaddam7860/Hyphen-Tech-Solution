import { Breadcrumbs } from "./breadcrumbs";
import { ButtonLink } from "./button";

type Props = { title: string; summary: string; eyebrow?: string; crumbs: { name: string; path: string }[]; cta?: { href: string; label: string }; note?: string };

export function PageHero({ title, summary, eyebrow, crumbs, cta, note }: Props) {
  return (
    <div className="dark-surface">
      <div className="wrap flex flex-col items-start gap-5 py-10 sm:py-16">
        <Breadcrumbs crumbs={crumbs} />
        {note ? <p className="eyebrow rounded border border-cyan px-3 py-1 text-cyan">{note}</p> : null}
        {eyebrow ? <p className="eyebrow text-cyan">{eyebrow}</p> : null}
        <h1 className="max-w-[20em]">{title}</h1>
        <p className="max-w-[40em] text-[1.1875rem] text-on-dark">{summary}</p>
        {cta ? <ButtonLink href={cta.href}>{cta.label}</ButtonLink> : null}
      </div>
    </div>
  );
}
