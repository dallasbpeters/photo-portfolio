"use client";

import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import type { ReactNode } from "react";
import { SWRConfig } from "swr";
import { AgentationTool } from "../components/AgentationTool";
import { AppErrorBoundary } from "../components/AppErrorBoundary";
import { ExtensionCollections } from "../components/ExtensionCollections";
import { SiteSettingsProvider } from "../theme/SiteSettingsProvider";
import { SiteUiMarker } from "../theme/SiteUiMarker";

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
