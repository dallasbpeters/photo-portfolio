import type { Metadata } from "next";
import localFont from "next/font/local";
import { applySiteOverrides, resolveSite } from "../config/sites";
import { THEME_BEFORE_PAINT } from "../theme/theme";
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

// The SITE_* overrides too: without them a site configured by its
// environment introduced itself as the fallback site.
const site = applySiteOverrides(resolveSite(process.env.SITE), process.env);

export const metadata: Metadata = {
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: site.shortName,
  },
  description: site.seo?.description ?? `${site.tagline} — ${site.ownerName}.`,
  icons: {
    apple: `/sites/${site.key}/icon512_rounded.png`,
    icon: `/sites/${site.key}/favicon.svg`,
  },
  manifest: "/api/manifest",
  // Read by hooks/useNewVersion.ts to tell an open tab a newer deploy is out.
  other: { "build-id": process.env.NEXT_PUBLIC_BUILD_ID ?? "" },
  title: { default: site.name, template: `%s · ${site.shortName}` },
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
      // The head script below sets the "dark" class before React arrives;
      // that one difference from the server's markup is expected.
      suppressHydrationWarning
    >
      <head>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed string built from theme/theme.ts constants, no user input.
          dangerouslySetInnerHTML={{ __html: THEME_BEFORE_PAINT }}
        />
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
