// The Pretex[t] logo the film draws: the kit's logo the render was given
// (inputProps.pretextLogoSvg, sent by the app's Render button), or the one
// baked in by scripts/sync-pretext-logo.mjs. Read once, as the film loads.
import { getInputProps } from "remotion";
import { pretextFromSvg } from "../../../scripts/pretextLogo.mjs";
import * as baked from "./pretextBaked";

const given =
  typeof window === "undefined"
    ? undefined
    : (() => {
        try {
          return (getInputProps() as { pretextLogoSvg?: string })
            .pretextLogoSvg;
        } catch {
          // Next's preview has no Remotion props; Studio and renders do.
        }
      })();

const fitted = (() => {
  if (!given) {
    return null;
  }
  try {
    return pretextFromSvg(given) as unknown as typeof baked;
  } catch {
    return null;
  }
})();

export const { PRETEXT, PRETEXT_GROUP, PRETEXT_VB } = fitted ?? baked;
