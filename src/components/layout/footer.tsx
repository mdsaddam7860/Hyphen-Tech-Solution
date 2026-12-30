import Image from "next/image";
import Link from "next/link";
import { CookieSettingsButton } from "@/components/consent/cookie-settings-button";
import { footerColumns, legalNav } from "@/lib/nav";
import { getPublicSiteConfig } from "@/server/content/provider";

export async function Footer() {
  const [cols, legal, cfg] = await Promise.all([
    footerColumns(),
    legalNav(),
    getPublicSiteConfig(),
  ]);
  return (
    <footer className="dark-surface border-t border-ink-700 text-[0.9375rem] text-on-dark">
      <div className="wrap flex flex-wrap gap-8 pt-14 pb-6">
        <div className="flex flex-[2_1_17.5rem] flex-col items-start gap-3">
          <Image src="/brand/hyphen-logo-light.png" alt="Hyphen Tech Solution" width={627} height={127} className="h-auto w-[200px]" />
          <p>Digital growth and technology solutions for growing businesses.</p>
          <a className="tap [overflow-wrap:anywhere]" href={`mailto:${cfg.email}`}>{cfg.email}</a>
          {cfg.phones.map((p) => <a key={p.href} className="tap" href={p.href}>{p.display}</a>)}
        </div>
        {cols.map((col) => (
          <div key={col.title} className="flex-[1_1_10rem]">
            <p className="font-semibold text-white">{col.title}</p>
            <ul>{col.links.map((l) => <li key={l.href}><Link className="tap !text-on-dark" href={l.href}>{l.label}</Link></li>)}</ul>
            {col.title === "Markets" ? <ul className="mt-2">{cfg.locations.map((l) => <li key={l}>{l}</li>)}</ul> : null}
          </div>
        ))}
        <div className="flex w-full flex-wrap items-center gap-x-6 border-t border-ink-700 pt-3 text-sm">
          <p>© {new Date().getFullYear()} {cfg.name}</p>
          {legal.map((l) => <Link key={l.href} className="tap !text-on-dark" href={l.href}>{l.label}</Link>)}
          <CookieSettingsButton />
        </div>
      </div>
    </footer>
  );
}
