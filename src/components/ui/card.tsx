import { Children } from "react";
import Link from "next/link";

type Props = { eyebrow?: string; title: string; text: string; href: string; cta: string; accent?: boolean; level?: "h2" | "h3" };

export function Card({ eyebrow, title, text, href, cta, accent, level: Heading = "h3" }: Props) {
  return (
    <article className={`card flex flex-col gap-3 ${accent ? "border-t-4 border-t-teal" : ""}`}>
      {eyebrow ? <p className="eyebrow text-teal">{eyebrow}</p> : null}
      <Heading className="text-[1.375rem] leading-snug">{title}</Heading>
      <p className="text-muted">{text}</p>
      <Link className="tap mt-auto font-semibold" href={href}>{cta}</Link>
    </article>
  );
}

export function CardGrid({ children }: { children: React.ReactNode }) {
  // Four cards sit 2×2 or 4 across, so the claims gate never leaves one alone on a row.
  const count = Children.count(children);
  const columns = count === 4 ? "sm:grid-cols-2 xl:grid-cols-4"
    : count === 5 ? "sm:grid-cols-2 lg:grid-cols-6 lg:[&>*]:col-span-2 lg:[&>*:nth-child(n+4)]:col-span-3 sm:max-lg:[&>*:last-child]:col-span-2"
    : "[grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]";
  return <div className={`grid gap-6 ${columns}`}>{children}</div>;
}
