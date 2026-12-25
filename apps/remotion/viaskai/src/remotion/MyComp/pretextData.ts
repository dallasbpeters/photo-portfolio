// The Pretex[t] logo the film draws: the kit's logo the render was given
// (inputProps.pretextLogoSvg, sent by the app's Render button), or the one
// baked in by scripts/sync-pretext-logo.mjs. Read once, as the film loads.
import { getInputProps } from "remotion";
import { pretextFromSvg } from "../../../scripts/pretextLogo.mjs";
import * as baked from "./pretextBaked";

const given = (() => {
  try {
    return (getInputProps() as { pretextLogoSvg?: string }).pretextLogoSvg;
  } catch {
    // The static Studio bundle evaluates this module before input props exist.
    // Use the baked logo until Remotion provides input props during rendering.
    return undefined;
  }
})();

const fitted = (() => {
  if (!given) return null;
  try {
    return pretextFromSvg(given) as unknown as typeof baked;
  } catch {
    return null;
  }
})();

export const { PRETEXT, PRETEXT_GROUP, PRETEXT_VB } = fitted ?? baked;
