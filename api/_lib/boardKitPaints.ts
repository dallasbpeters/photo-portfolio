import {
  mapPalettePaints,
  paletteIds,
  paletteToken,
  parsePaletteToken,
} from "../../config/paletteBinding.js";
import type { BrandKitDto } from "./brandKitStore.js";

/**
 * A board's kit colours as the kits have them now.
 *
 * On a board a colour is saved as `var(--kit-<kitId>-<paletteId>, #hex)`.
 * The editor sets those variables from every kit, so it shows the kit's
 * current colour; a published board can't read kits, so it fell back to the
 * hex saved with the layer, and a palette change after that (a new primary)
 * showed on the board but never on its published page. This rewrites the
 * fallbacks before the board is sent, so both agree.
 */
export const withKitPaints = <T>(
  value: T,
  kits: readonly Pick<BrandKitDto, "id" | "resolvedDoc">[]
): T => {
  const colors = new Map<string, string>();
  for (const kit of kits) {
    const { palette } = kit.resolvedDoc;
    paletteIds(palette).forEach((id, i) => {
      const hex = palette[i]?.value;
      if (hex) {
        colors.set(`${kit.id}-${id}`, hex);
      }
    });
  }
  if (colors.size === 0) {
    return value;
  }
  return mapPalettePaints(value, (paint) => {
    const match = parsePaletteToken(paint);
    const hex = match ? colors.get(match[1]) : undefined;
    return match && hex ? paletteToken(match[1], hex) : paint;
  });
};

/** Whether anything in it is tied to a kit colour (so kits are worth loading). */
export const usesKitPaints = (value: unknown): boolean =>
  JSON.stringify(value).includes("var(--kit-");
