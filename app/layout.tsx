import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { resolveSite } from "../config/sites";
import { AppProviders } from "./providers";
import "../index.css";

const inter = localFont({
  display: "swap",
  preload: false,
  src: "./fonts/inter-latin-wght-normal.woff2",
  variable: "--next-font-inter",
  weight: "100 900",
});

const cormorant = localFont({
  display: "swap",
  preload: false,
  src: "./fonts/cormorant-garamond-latin-wght-normal.woff2",
  variable: "--next-font-cormorant-garamond",
  weight: "300 700",
});

const site = resolveSite(process.env.SITE);

export const metadata: Metadata = {
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: site.shortName,
  },
  description: `${site.tagline} — ${site.ownerName}.`,
  icons: {
    apple: `/sites/${site.key}/icon512_rounded.png`,
    icon: `/sites/${site.key}/favicon.svg`,
  },
  manifest: "/api/manifest",
  title: site.name,
};

export const viewport = {
  initialScale: 1,
  themeColor: site.themeColor,
  width: "device-width",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      className={`${inter.variable} ${cormorant.variable}`}
      data-next-fonts="true"
      lang="en"
    >
      <head>
        <Script
          id="theme-before-paint"
          src="/theme-before-paint.js"
          strategy="beforeInteractive"
        />
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
