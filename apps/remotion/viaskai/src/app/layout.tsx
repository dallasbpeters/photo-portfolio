import type { Metadata, Viewport } from "next";
import "../../styles/global.css";

export const metadata: Metadata = {
  description: "Remotion rendering on Vercel Sandbox",
  title: "Remotion rendering on Vercel Sandbox",
};

export const viewport: Viewport = {
  initialScale: 1,
  maximumScale: 1,
  width: "device-width",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-background">{children}</body>
    </html>
  );
}
