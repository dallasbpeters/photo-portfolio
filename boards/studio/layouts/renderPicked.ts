import { paletteFor } from "../chosenColors";
import { defaultsOf, IMAGE_TOOLS } from "../tools";
import { type StudioValues, withColorKeys } from "../types";
import type { BrandCopy } from "./brandCopy";

/**
 * A Studio picture picked for under a layout (a card background), drawn as
 * that tool draws it in the Studio: its own settings over its defaults, and
 * its own chosen colors over the brand's. Not the layout's colors: a saved
 * look must come back the way it was saved.
 */
export const renderPicked = (
  id: string,
  picked: StudioValues,
  at: { h: number; w: number },
  from: { brand: BrandCopy | null; brandPalette: string[]; self: string }
): string | null => {
  const other = IMAGE_TOOLS.find((t) => t.id === id && t.id !== from.self);
  if (!other) {
    return null;
  }
  const values = { ...defaultsOf(other.params), ...withColorKeys(picked) };
  return other.render(values, {
    brand: from.brand,
    height: at.h,
    image: null,
    palette: paletteFor(other.params, values, from.brandPalette),
    width: at.w,
  });
};
