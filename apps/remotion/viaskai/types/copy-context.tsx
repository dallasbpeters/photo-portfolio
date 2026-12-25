"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_STUDIO_TEXT, type StudioText } from "./copy";

export const StudioTextContext = createContext<StudioText>(DEFAULT_STUDIO_TEXT);
export const StudioLogoContext = createContext("");

export const useStudioText = () => useContext(StudioTextContext);
export const useStudioLogo = () => useContext(StudioLogoContext);

export function StudioCompositionProvider({
  children,
  logoSvg,
  text,
}: {
  children: ReactNode;
  logoSvg?: string;
  text: StudioText;
}) {
  return (
    <StudioTextContext.Provider value={text}>
      <StudioLogoContext.Provider value={logoSvg ?? ""}>
        {children}
      </StudioLogoContext.Provider>
    </StudioTextContext.Provider>
  );
}
