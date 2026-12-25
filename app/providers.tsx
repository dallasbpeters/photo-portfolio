"use client";

import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import dynamic from "next/dynamic";
import { type ReactNode, Suspense, useEffect, useState } from "react";
import { SWRConfig } from "swr";
import { AgentationTool } from "../components/AgentationTool";
import { AppErrorBoundary } from "../components/AppErrorBoundary";
import { ExtensionCollections } from "../components/ExtensionCollections";
import { registerServiceWorker } from "../lib/registerServiceWorker";
import { SiteSettingsProvider } from "../theme/SiteSettingsProvider";
import { SiteUiMarker } from "../theme/SiteUiMarker";
import { applyTheme, storedTheme } from "../theme/theme";

/** The saved theme and the service worker, once the page is in the browser. */
function BrowserSetup() {
  useEffect(() => {
    try {
      applyTheme(storedTheme());
    } catch {
      // Storage and system theme access are optional.
    }
    registerServiceWorker();
  }, []);

  return null;
}

/**
 * The Typekit kit (Vinyl and Rift, for the canvas's Cover node), added after
 * the first paint. Only the Cover node needs these faces, and waiting on
 * Adobe's server held every page back, a live site's for up to 2.5 s.
 */
const TYPEKIT = "https://use.typekit.net/zyw2lhc.css";

function TypekitFonts() {
  useEffect(() => {
    if (document.querySelector(`link[href="${TYPEKIT}"]`)) {
      return;
    }
    const link = document.createElement("link");
    link.href = TYPEKIT;
    link.rel = "stylesheet";
    document.head.append(link);
  }, []);
  return null;
}

/**
 * Keeps ~/Brand Kits in step with the brand kits, in the desktop app only:
 * loaded only there, so the site's visitors never download it.
 */
const KitSync = dynamic(
  () => import("../boards/brand/kitSync/KitSync").then((m) => m.KitSync),
  { ssr: false }
);

function DesktopKitSync() {
  // Read after mount: the server has no window, and the first client render
  // has to match the server's.
  const [desktop, setDesktop] = useState(false);
  useEffect(() => setDesktop(Boolean(window.photosDesktop?.kitSync)), []);
  return desktop ? <KitSync /> : null;
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <SWRConfig
      value={{
        dedupingInterval: 10_000,
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
      }}
    >
      <AppErrorBoundary>
        <SiteSettingsProvider>
          <BrowserSetup />
          <TypekitFonts />
          <DesktopKitSync />
          <SiteUiMarker />
          {children}
          <ExtensionCollections />
          <Analytics />
          <SpeedInsights />
          {/* It reads the address, which a prerendered page does not have
              until it reaches the browser. */}
          <Suspense fallback={null}>
            <AgentationTool />
          </Suspense>
        </SiteSettingsProvider>
      </AppErrorBoundary>
    </SWRConfig>
  );
}
