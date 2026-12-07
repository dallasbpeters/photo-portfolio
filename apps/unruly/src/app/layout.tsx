import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  description: "Post what you know, under your own name.",
  robots: { follow: false, index: false },
  title: "Unruly Authors",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* The brand kit, live (app/api/brand-kit): its colours, faces and
            component classes. A kit change shows here with no deploy. */}
        <link href="/api/brand-kit" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
