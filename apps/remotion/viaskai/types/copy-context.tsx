"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { continueRender, delayRender } from "remotion";
import { DEFAULT_STUDIO_TEXT, type StudioText } from "./copy";

export const StudioTextContext = createContext<StudioText>(DEFAULT_STUDIO_TEXT);
export const StudioLogoContext = createContext("");

export const useStudioText = () => useContext(StudioTextContext);
export const useStudioLogo = () => useContext(StudioLogoContext);

/**
 * The brand's chosen logo, read live from the kit when a film is given none.
 * The Studio's videos start with no logo; without this they would show the
 * copy baked at the last build (scripts/sync-logo.mjs), which goes stale as
 * soon as the logo is changed in the kit. Where the app's API isn't there (a
 * render from the command line), the baked copy stays.
 */
const useKitLogo = (given: string) => {
  const [live, setLive] = useState("");
  useEffect(() => {
    if (given || typeof window === "undefined" || !/^https?:/.test(location.protocol)) {
      return;
    }
    const handle = delayRender("Reading the brand's logo", { timeoutInMilliseconds: 15_000 });
    fetch("/api/remotion/logos", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { options: [] }))
      .then((body: { options?: { chosen?: boolean; svg: string }[] }) => {
        const options = body.options ?? [];
        const chosen = options.find((o) => o.chosen) ?? options[0];
        if (chosen?.svg) {
          setLive(chosen.svg);
        }
      })
      .catch(() => undefined)
      .finally(() => continueRender(handle));
  }, [given]);
  return given || live;
};

export function StudioCompositionProvider({
  children,
  logoSvg,
  text,
}: {
  children: ReactNode;
  logoSvg?: string;
  text: StudioText;
}) {
  const logo = useKitLogo(logoSvg ?? "");
  return (
    <StudioTextContext.Provider value={text}>
      <StudioLogoContext.Provider value={logo}>
        {children}
      </StudioLogoContext.Provider>
    </StudioTextContext.Provider>
  );
}
