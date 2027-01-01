import { lastValues, rememberValues } from "../presets";
import { readBar, rememberBar } from "./barMemory";
import { COVER_TOOL_ID } from "./coverSettings";

/**
 * Once in each browser: the covers' look changed, and settings remembered from
 * before would hide it. The style's words go back to the usual ones, and the
 * prompt to taking a scene as written. The colors, model, size and references
 * stay as they were, and so do the settings saved under a name.
 */

const KEY = "studio:cover-look";
const LOOK = "flat";

export const startFlat = (): void => {
  try {
    if (localStorage.getItem(KEY) === LOOK) {
      return;
    }
    localStorage.setItem(KEY, LOOK);
  } catch {
    // Private windows and full storage: nothing is remembered to hide it.
    return;
  }
  const last = lastValues(COVER_TOOL_ID);
  if (last?.style) {
    rememberValues(COVER_TOOL_ID, { ...last, style: "" });
  }
  const bar = readBar();
  if (bar.kind === "idea") {
    rememberBar({ ...bar, kind: "scene" });
  }
};
