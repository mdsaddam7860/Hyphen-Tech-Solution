"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Role } from "@prisma/client";
import { adminFetch } from "./api-client";

type ShellProps = {
  user: { id: string; name: string; email: string; role: Role; totpEnabled: boolean };
  permissions: string[];
  children: React.ReactNode;
};

type NavSection = {
  heading?: string;
  items: { label: string; href: string; need?: string }[];
};

const SECTIONS: NavSection[] = [
  { items: [{ label: "Dashboard", href: "/admin", need: "dashboard:read" }] },
  {
    heading: "CONTENT",
    items: [
      { label: "Pages", href: "/admin/cms/pages", need: "cms:read" },
      { label: "Services", href: "/admin/cms/services", need: "cms:read" },
      { label: "Platforms", href: "/admin/cms/platforms", need: "cms:read" },
      { label: "Integrations", href: "/admin/cms/integrations", need: "cms:read" },
      { label: "Industries", href: "/admin/cms/industries", need: "cms:read" },
      { label: "Regions", href: "/admin/cms/regions", need: "cms:read" },
      { label: "Blog", href: "/admin/cms/blog", need: "cms:read" },
      { label: "Case studies", href: "/admin/cms/case-studies", need: "cms:read" },
      { label: "Legal pages", href: "/admin/cms/legal", need: "cms:read" },
      { label: "FAQs", href: "/admin/cms/faqs", need: "cms:read" },
      { label: "Approvals", href: "/admin/cms/approvals", need: "approvals:read_internal" },
    ],
  },
  {
    heading: "SITE",
    items: [
      { label: "Navigation & footer", href: "/admin/site/navigation", need: "cms:read" },
      { label: "Media library", href: "/admin/site/media", need: "media:read" },
    ],
  },
  {
    heading: "SEO",
    items: [
      { label: "SEO overview", href: "/admin/seo", need: "seo:read" },
      { label: "Redirects", href: "/admin/seo/redirects", need: "seo:read" },
    ],
  },
  {
    heading: "LEADS",
    items: [{ label: "Enquiries", href: "/admin/leads", need: "leads:read" }],
  },
  {
    heading: "SYSTEM",
    items: [
      { label: "Users and roles", href: "/admin/system/users", need: "users:read" },
      { label: "Settings", href: "/admin/system/settings", need: "settings:read" },
      { label: "Integrations setup", href: "/admin/system/integrations", need: "settings:read" },
      { label: "Audit log", href: "/admin/system/audit-log", need: "audit:read" },
    ],
  },
];

const ROLE_TEXT: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  EDITOR: "Editor",
  SEO_MANAGER: "SEO Manager",
};

function SidebarLinks({
  pathname,
  permSet,
  onNavigate,
}: {
  pathname: string;
  permSet: Set<string>;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Admin" className="admin-sidebar-scroll flex-1 overflow-y-auto overscroll-contain px-3 py-4 pr-2">
      {SECTIONS.map((sec, sIdx) => {
        const visible = sec.items.filter((i) => !i.need || permSet.has(i.need));
        if (!visible.length) return null;
        return (
          <div key={sIdx} className={sIdx ? "mt-5" : ""}>
            {sec.heading ? (
              <p className="mb-1.5 px-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#6d8595]">
                {sec.heading}
              </p>
            ) : null}
            <ul className="space-y-0.5">
              {visible.map((item) => {
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-9 items-center rounded px-2.5 py-1.5 text-[13.5px] font-medium no-underline transition-colors ${
                        active
                          ? "bg-[#122d3e] text-[#22d3e6]"
                          : "text-[#c7d6df] hover:bg-[#122735] hover:text-white"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export function AdminShell({ user, permissions, children }: ShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const permSet = new Set(permissions);
  // Track which route opened each menu so navigating closes them without a setState-in-effect
  const [drawerOpenPath, setDrawerOpenPath] = useState<string | null>(null);
  const [userMenuOpenPath, setUserMenuOpenPath] = useState<string | null>(null);
  const drawerOpen = drawerOpenPath === pathname;
  const userMenuOpen = userMenuOpenPath === pathname;
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const closeDrawer = useCallback(() => setDrawerOpenPath(null), []);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (mq.matches) setDrawerOpenPath(null);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpenPath(null);
        menuBtnRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (!userMenuRef.current?.contains(e.target as Node)) setUserMenuOpenPath(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setUserMenuOpenPath(null);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [userMenuOpen]);

  async function onLogout() {
    await adminFetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  const initials = (user.name || user.email).trim().slice(0, 1).toUpperCase();

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-[#f4f7f8] text-[#1b2b36]">
      <aside className="admin-sidebar hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col border-r border-[#1e3140] bg-[#0b1b26] text-[#b8c9d3]">
        <div className="border-b border-[#1e3140] px-5 py-4">
          <Link href="/admin" className="block">
            <Image src="/brand/hyphen-logo-light.png" alt="Hyphen Tech Solution" width={627} height={127} className="h-auto w-[148px]" />
          </Link>
          <p className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#22d3e6]">Admin Console</p>
        </div>

        <SidebarLinks pathname={pathname} permSet={permSet} />

        <div className="border-t border-[#1e3140] px-4 py-3 text-xs">
          <p className="truncate font-semibold text-white">{user.name}</p>
          <p className="truncate text-[#8aa2b1]">{ROLE_TEXT[user.role]}</p>
          <div className="mt-2.5 flex items-center gap-3">
            <Link href="/" className="!text-[#22d3e6] hover:underline" target="_blank" rel="noopener noreferrer">
              View site
            </Link>
            <button type="button" onClick={onLogout} className="cursor-pointer text-[#c7d6df] hover:text-white hover:underline">
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Admin navigation menu">
          <div className="fixed inset-0 bg-[#0b1b26]/60" onClick={closeDrawer} aria-hidden="true" />
          <aside className="admin-sidebar relative z-10 flex h-full w-[min(85vw,17.5rem)] flex-col border-r border-[#1e3140] bg-[#0b1b26] text-[#b8c9d3]">
            <div className="flex items-center justify-between gap-2 border-b border-[#1e3140] px-4 py-3.5">
              <Link href="/admin" onClick={closeDrawer} className="min-w-0">
                <Image src="/brand/hyphen-logo-light.png" alt="Hyphen Tech Solution" width={627} height={127} className="h-auto w-[132px]" />
              </Link>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close navigation menu"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded border border-[#2a4050] text-sm text-white hover:bg-[#122735]"
              >
                ✕
              </button>
            </div>

            <SidebarLinks pathname={pathname} permSet={permSet} onNavigate={closeDrawer} />

            <div className="border-t border-[#1e3140] px-4 py-3 text-xs">
              <p className="truncate font-semibold text-white">{user.name}</p>
              <p className="truncate text-[#8aa2b1]">{ROLE_TEXT[user.role]} · MFA {user.totpEnabled ? "On" : "Off"}</p>
              <div className="mt-2.5 flex items-center gap-4">
                <Link href="/" onClick={closeDrawer} className="!text-[#22d3e6] hover:underline" target="_blank" rel="noopener noreferrer">
                  View site
                </Link>
                <button type="button" onClick={onLogout} className="cursor-pointer text-[#c7d6df] hover:text-white hover:underline">
                  Sign out
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-2 border-b border-[#d4dee3] bg-white px-3 py-2 text-xs text-[#4a5c68] sm:px-5 lg:h-12 lg:px-6 lg:py-0">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setDrawerOpenPath(pathname)}
              aria-expanded={drawerOpen}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded border border-[#d4dee3] bg-white text-[#0b1b26] hover:bg-[#f4f7f8] lg:hidden"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <span className="truncate font-mono text-[11px] uppercase tracking-[0.04em] text-[#0b1b26] sm:text-xs">
              <span className="hidden sm:inline">Hyphen Tech Solution · </span>Internal Admin
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <span className="hidden md:inline">
              MFA:{" "}
              <strong className={user.totpEnabled ? "text-[#0f6e4c]" : "text-[#a8231b]"}>
                {user.totpEnabled ? "On" : "Off"}
              </strong>
            </span>
            <span className="hidden max-w-[200px] truncate lg:inline">{user.email}</span>

            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpenPath((prev) => (prev === pathname ? null : pathname))}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                className="flex h-9 cursor-pointer items-center gap-2 rounded border border-[#d4dee3] bg-[#f4f7f8] px-2 text-xs font-medium text-[#0b1b26] hover:bg-[#e8eff2]"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0b1b26] font-mono text-[11px] font-semibold text-[#22d3e6]">
                  {initials}
                </span>
                <span className="hidden max-w-[120px] truncate sm:inline">{user.name}</span>
                <span aria-hidden="true" className="text-[10px]">▾</span>
              </button>

              {userMenuOpen ? (
                <div role="menu" className="absolute right-0 mt-1.5 w-56 rounded-md border border-[#d4dee3] bg-white py-2 text-xs shadow-sm">
                  <div className="border-b border-[#d4dee3] px-3 pb-2">
                    <p className="truncate font-semibold text-[#0b1b26]">{user.name}</p>
                    <p className="truncate text-[#4a5c68]">{user.email}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#00647d]">{ROLE_TEXT[user.role]} · MFA {user.totpEnabled ? "On" : "Off"}</p>
                  </div>
                  <div className="pt-1">
                    <Link href="/" target="_blank" rel="noopener noreferrer" onClick={() => setUserMenuOpenPath(null)} className="block px-3 py-2 text-[#1b2b36] no-underline hover:bg-[#f4f7f8]">
                      View public website
                    </Link>
                    <button
                      type="button"
                      onClick={onLogout}
                      className="block w-full cursor-pointer px-3 py-2 text-left text-[#a8231b] hover:bg-[#fdf3f2]"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-3 tabular-nums sm:p-5 lg:p-6">
          <div className="mx-auto w-full max-w-[1440px] min-w-0">{children}</div>
        </main>
      </div>
    </div>
  );
}
