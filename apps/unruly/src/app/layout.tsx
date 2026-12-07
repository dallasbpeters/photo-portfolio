import type { Metadata } from "next";
import { Bebas_Neue, Public_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const display = Bebas_Neue({
  subsets: ["latin"],
  variable: "--font-display",
  weight: "400",
});
const body = Public_Sans({ subsets: ["latin"], variable: "--font-text" });

export const metadata: Metadata = {
  description: "Post what you know, under your own name.",
  robots: { follow: false, index: false },
  title: "Unruly Authors",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html className={`${display.variable} ${body.variable}`} lang="en">
      <body>{children}</body>
    </html>
  );
}
