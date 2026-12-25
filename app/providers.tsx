"use client";

import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { type ReactNode, useEffect } from "react";
import { SWRConfig } from "swr";
import { AgentationTool } from "../components/AgentationTool";
import { AppErrorBoundary } from "../components/AppErrorBoundary";
import { ExtensionCollections } from "../components/ExtensionCollections";
import { SiteSettingsProvider } from "../theme/SiteSettingsProvider";
import { SiteUiMarker } from "../theme/SiteUiMarker";
import { applyTheme, storedTheme } from "../theme/theme";

function ThemeBootstrap() {
  useEffect(() => {
    try {
      applyTheme(storedTheme());
    } catch {
      // Storage and system theme access are optional.
    }
  }, []);

  return null;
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
          <ThemeBootstrap />
          <SiteUiMarker />
          {children}
          <ExtensionCollections />
          <Analytics />
          <SpeedInsights />
          <AgentationTool />
        </SiteSettingsProvider>
      </AppErrorBoundary>
    </SWRConfig>
  );
}
