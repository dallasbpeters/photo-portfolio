// The [via]skai logo the film draws: the kit's logo the render was given
// (inputProps.viaskaiLogoSvg, sent by the app's Render button), or the one
// baked in by scripts/sync-logo.mjs when none is given (the Studio, a local
// render). Read once, as the film loads: getInputProps works at load time.
import { getInputProps } from "remotion";
import { fitLogo } from "../scripts/fitLogo.mjs";
import * as baked from "./logoBaked";

const given =
  typeof window === "undefined"
    ? undefined
    : (() => {
        try {
          return (getInputProps() as { viaskaiLogoSvg?: string })
            .viaskaiLogoSvg;
        } catch {}
      })();

const fitted = (() => {
  if (!given) {
    return null;
  }
  try {
    return fitLogo(given) as Omit<typeof baked, "CLOUDS">;
  } catch {
    return null;
  }
})();

export const { BRACKETS, FIT, FIT_TRANSFORM, LAYOUT, MINT, SKAI, VIA } =
  fitted ?? baked;
export const { CLOUDS } = baked;
