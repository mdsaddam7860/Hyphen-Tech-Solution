"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { NavGroup, NavLink } from "@/lib/nav";

type Props = { groups: NavGroup[]; primary: NavLink[]; extra: NavLink[]; whatsapp: string };

const Note = ({ text }: { text: string }) => (
  <span className="ml-2 inline-block rounded border border-line px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-muted">{text}</span>
);

export function HeaderClient({ groups, primary, extra, whatsapp }: Props) {
  const pathname = usePathname();
  // Menus are stored with the path they were opened on, so navigating closes them.
  const [open, setOpen] = useState<{ menu: "services" | "mobile"; path: string } | null>(null);
  const current = open?.path === pathname ? open.menu : null;
  const servicesButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const header = useRef<HTMLElement>(null);

  const toggle = (menu: "services" | "mobile") => setOpen(current === menu ? null : { menu, path: pathname });
  const close = useCallback(() => setOpen(null), []);

  // A modal <dialog> gives focus containment, Escape and an inert background.
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (current === "mobile" && !d.open) {
      d.showModal();
      document.body.style.overflow = "hidden";
    } else if (current !== "mobile" && d.open) {
      d.close();
    }
    return () => { document.body.style.overflow = ""; };
  }, [current]);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, [close]);

  useEffect(() => {
    if (current !== "services") return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); servicesButton.current?.focus(); } };
    const onOutside = (e: Event) => { if (!header.current?.contains(e.target as Node)) close(); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("focusin", onOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
    };
  }, [current, close]);

  const active = (href: string) => (pathname === href ? ("page" as const) : undefined);
  const navClass = "tap font-medium !text-text no-underline aria-[current=page]:underline underline-offset-8";

  return (
    <header ref={header} className="sticky top-0 z-20 border-b border-line bg-white">
      <div className="wrap flex min-h-16 items-center justify-between gap-4">
        <Link href="/" className="tap" onClick={close}>
          <Image src="/brand/hyphen-logo.png" alt="Hyphen Tech Solution home" width={627} height={127} preload className="h-auto w-[150px] xl:w-[200px]" />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
          {groups.length ? (
            <>
              <button ref={servicesButton} type="button" className="tap cursor-pointer font-medium" aria-expanded={current === "services"} aria-controls="services-panel" onClick={() => toggle("services")}>
                Services <span aria-hidden="true">&nbsp;▾</span>
              </button>
              {/* Directly after its button so Tab moves into the panel; positioned against the header. */}
              <div id="services-panel" hidden={current !== "services"} className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-y border-line bg-white shadow-lg">
                <div className="wrap grid gap-6 py-6" style={{ gridTemplateColumns: `repeat(${Math.max(groups.length, 1)}, minmax(0, 1fr))` }}>
                  {groups.map((g) => (
                    <div key={g.title}>
                      <p className="font-semibold">{g.title}</p>
                      <ul className="text-[0.9375rem]">{g.links.map((l) => <li key={l.href} className={l.sub ? "pl-3" : ""}><Link href={l.href} className="tap" aria-current={active(l.href)} onClick={close}>{l.label}{l.note ? <Note text={l.note} /> : null}</Link></li>)}</ul>
                    </div>
                  ))}
                  <p className="col-span-full"><Link href="/services" className="tap font-semibold" onClick={close}>All services</Link></p>
                </div>
              </div>
            </>
          ) : null}
          {primary.map((l) => <Link key={l.href} href={l.href} aria-current={active(l.href)} className={navClass}>{l.label}</Link>)}
          <Link href="/contact" className="btn btn-primary !min-h-11">Book a consultation</Link>
        </nav>

        <div className="flex items-center gap-3 lg:hidden">
          <Link href="/contact" className="tap whitespace-nowrap font-semibold max-[359px]:!hidden">Talk to us</Link>
          <button ref={menuButton} type="button" className="btn btn-secondary !min-h-11" aria-haspopup="dialog" aria-expanded={current === "mobile"} onClick={() => toggle("mobile")}>Menu</button>
        </div>
      </div>

      <dialog ref={dialog} aria-label="Menu" onClose={() => { close(); menuButton.current?.focus(); }} className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-white p-0 text-text lg:hidden">
        <div className="flex min-h-16 items-center justify-between border-b border-line px-4">
          <p className="font-semibold">Menu</p>
          <button type="button" className="btn btn-secondary !min-h-11" onClick={close}>Close</button>
        </div>
        <nav aria-label="Mobile" className="px-4 pb-8">
          {groups.map((g) => (
            <details key={g.title} className="group border-b border-line">
              <summary className="tap w-full cursor-pointer justify-between font-semibold">{g.title}<span aria-hidden="true" className="group-open:rotate-180">▾</span></summary>
              <ul className="pb-2">{g.links.map((l) => <li key={l.href} className={l.sub ? "pl-4" : ""}><Link href={l.href} className="tap w-full" onClick={close}>{l.label}{l.note ? <Note text={l.note} /> : null}</Link></li>)}</ul>
            </details>
          ))}
          <ul className="mt-4 border-t border-line pt-2">
            {extra.map((l) => <li key={l.href}><Link href={l.href} className="tap w-full font-semibold" onClick={close}>{l.label}</Link></li>)}
          </ul>
          <Link href="/contact" className="btn btn-primary mt-4 w-full" onClick={close}>Book a consultation</Link>
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-secondary mt-2 w-full">Chat on WhatsApp</a>
        </nav>
      </dialog>
    </header>
  );
}
