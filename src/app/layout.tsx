import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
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
const mono = localFont({
  variable: "--font-plex-mono",
  display: "swap",
  preload: false,
  src: "../fonts/ibm-plex-mono-latin-400-normal.woff2",
});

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

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cfg = await getPublicSiteConfig();
  const gtmId =
    process.env.GTM_CONTAINER_ID?.trim() ||
    process.env.NEXT_PUBLIC_GTM_ID?.trim();

  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <head>
        {gtmId ? (
          <Script id="gtm-init" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${gtmId}');`}
          </Script>
        ) : null}
      </head>
      <body suppressHydrationWarning>
        {gtmId ? (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(
                gtmId
              )}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        ) : null}
        {children}
      </body>
    </html>
  );
}
