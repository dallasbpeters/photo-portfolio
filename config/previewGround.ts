/**
 * What a component preview is drawn on when the component has no surface of
 * its own. A clear component with light text ("Ghost Dark") is made for a
 * dark ground; drawn on the page's white it is invisible, and the docs'
 * accessibility scan measures it against white and fails it.
 */

const HEX = /#([0-9a-f]{6})([0-9a-f]{2})?(?![0-9a-f])/gi;
/** Text lighter than this reads as made for a dark ground. */
const LIGHT_TEXT = 0.5;

/** The last hex colour in a value: `var(--kit-x, #faf8f5)` is `#faf8f5`. */
const hexOf = (value: string | undefined) => {
  const found = [...(value ?? "").matchAll(HEX)].at(-1);
  return found ? { alpha: found[2], rgb: found[1] } : null;
};

const channel = (byte: number) => {
  const c = byte / 255;
  return c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** WCAG relative luminance of a six-digit hex colour, 0 to 1. */
const luminance = (rgb: string) => {
  const [r, g, b] = [0, 2, 4].map((i) =>
    channel(Number.parseInt(rgb.slice(i, i + 2), 16))
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const isClear = (background: string | undefined) => {
  if (!background || background.trim() === "transparent") {
    return true;
  }
  return hexOf(background)?.alpha?.toLowerCase() === "00";
};

/**
 * The kit's darkest colour, when the component is clear and its text is
 * light; otherwise undefined, and the preview keeps the page's ground.
 */
export const darkGroundFor = (
  sample: { background?: string; color?: string },
  palette: { value: string }[]
): string | undefined => {
  const text = hexOf(sample.color);
  if (!(text && isClear(sample.background))) {
    return;
  }
  if (luminance(text.rgb) < LIGHT_TEXT) {
    return;
  }
  const [darkest] = palette
    .map((entry) => hexOf(entry.value))
    .filter((hex): hex is NonNullable<typeof hex> => hex !== null)
    .sort((a, b) => luminance(a.rgb) - luminance(b.rgb));
  return darkest ? `#${darkest.rgb}` : "#000000";
};
