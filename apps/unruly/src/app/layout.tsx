import type { Metadata } from "next";
import type { ReactNode } from "react";
import { liveKitLogos } from "@/lib/brandKit";
import "./globals.css";

/** The tab's icon is the kit's Icon logo, as the kit has it now. */
export async function generateMetadata(): Promise<Metadata> {
  const logos = await liveKitLogos();
  const icon = logos.icon ?? logos.avatar;
  return {
    description:
      "Employee thought leadership with guardrails: a sourced daily brief, drafts in each expert's own voice, and approval before anything goes live.",
    ...(icon ? { icons: { apple: icon, icon } } : {}),
    robots: { follow: false, index: false },
    title: "Unruly Authors",
  };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* The brand kit, live (app/api/brand-kit): its colours, faces and
            component classes. A kit change shows here with no deploy. */}
        <link href="/api/brand-kit" rel="stylesheet" />
        {/* The kit's faces load from Adobe Fonts and Google, by way of the
            kit stylesheet: connect early so headlines aren't blank while
            they arrive. */}
        <link crossOrigin="" href="https://use.typekit.net" rel="preconnect" />
        <link crossOrigin="" href="https://p.typekit.net" rel="preconnect" />
        <link
          crossOrigin=""
          href="https://api.fontshare.com"
          rel="preconnect"
        />
        <link
          crossOrigin=""
          href="https://cdn.fontshare.com"
          rel="preconnect"
        />
        <link
          crossOrigin=""
          href="https://fonts.gstatic.com"
          rel="preconnect"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
