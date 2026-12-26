import { paintFallback, parsePaletteToken } from "./paletteBinding.ts";

/**
 * A frame's own background colour (config.fill): a hex colour, or a brand
 * palette token (config/paletteBinding.ts) that follows the brand's colour.
 * It paints the frame's surface everywhere it is drawn (the canvas, the
 * frame editor, previews, PNG, print), and in print it fills the bleed by
 * itself. Before it, a background was a rectangle layer the size of the
 * frame (CreativeEditor's backgroundOf), which still works.
 */

const HEX = /^#[\da-f]{6}(?:[\da-f]{2})?$/i;
const CLEAR = /^#[\da-f]{6}00$/i;

/** A colour a frame may keep: hex, or a palette token. Else null. */
export const cleanFrameFill = (value: unknown): string | null =>
  typeof value === "string" && (HEX.test(value) || parsePaletteToken(value))
    ? value
    : null;

/** The frame's colour as CSS (a token works as CSS), or null for none. */
export const frameFillOf = (
  frame: { config?: Record<string, unknown> | null } | null | undefined
): string | null => {
  const fill = cleanFrameFill(frame?.config?.fill);
  // Fully clear is no colour: the old "none" value.
  return fill && !CLEAR.test(fill) ? fill : null;
};

/** The frame's colour as plain hex, for canvas drawing and contrast. */
export const frameFillHex = (
  frame: { config?: Record<string, unknown> | null } | null | undefined
): string | null => {
  const fill = frameFillOf(frame);
  return fill ? paintFallback(fill) : null;
};
