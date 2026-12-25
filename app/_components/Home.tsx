"use client";

import { BrowserRouter } from "react-router-dom";
import { SWRConfig } from "swr";
import { startLiveSite } from "../../sites/liveSiteEarly";
import { HomePage } from "../../spa-pages/HomePage";
import { SiteSettingsProvider } from "../../theme/SiteSettingsProvider";

if (typeof window !== "undefined") {
  startLiveSite(window.location.pathname);
}

/** The public home route, isolated from admin and canvas modules. */
export default function Home() {
  return (
    <SWRConfig
      value={{
        dedupingInterval: 10_000,
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
      }}
    >
      <SiteSettingsProvider>
        <BrowserRouter>
          <HomePage />
        </BrowserRouter>
      </SiteSettingsProvider>
    </SWRConfig>
  );
}
