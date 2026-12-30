import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { getPublicSiteConfig } from "@/server/content/provider";
import "./globals.css";

const sans = localFont({
  variable: "--font-plex-sans",
  display: "swap",
  src: [
    { path: "../fonts/ibm-plex-sans-latin-400-normal.woff2", weight: "400" },
    { path: "../fonts/ibm-plex-sans-latin-500-normal.woff2", weight: "500" },
    { path: "../fonts/ibm-plex-sans-latin-600-normal.woff2", weight: "600" },
  ],
});
const mono = localFont({ variable: "--font-plex-mono", display: "swap", preload: false, src: "../fonts/ibm-plex-mono-latin-400-normal.woff2" });

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getPublicSiteConfig();
  return {
    metadataBase: new URL(cfg.url),
    title: { default: cfg.name, template: `%s | ${cfg.name}` },
    description: cfg.description,
    robots: cfg.indexable ? undefined : { index: false, follow: false },
  };
}
export const viewport: Viewport = { themeColor: "#0b1b26" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
