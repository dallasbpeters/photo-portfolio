import type { Metadata, Viewport } from "next";
import Script from 'next/script'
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
      <body className="bg-background">
      {children}
      <Script 
        src="https://www.dallaspeters.com/modules/feedback/feedback.js" 
        data-key="fb_0j6creh80qd6i13skmvjrvik" 
        strategy="beforeInteractive"
        async></Script>
      
      </body>
    </html>
  );
}
