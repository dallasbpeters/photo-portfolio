/**
 * The kit export in the app's own units: no pixel values. The brand kit
 * stores sizes in px; the stylesheet the app uses (public/brand/pretext-kit.css)
 * is rewritten from it on every kit change, so the conversion happens here,
 * in the export, or it is lost the next time the kit is saved.
 *
 *   font sizes      → --font-small / --font-medium / --font-large / --font-x-large
 *   spacing         → --space-1 … --space-n, the kit's spacing steps
 *   everything else → rem (16px = 1rem)
 */

/** The text sizes the app is built on. */
export const FONT_TOKENS = [
  ["--font-small", "0.75rem"],
  ["--font-medium", "0.85rem"],
  ["--font-large", "1rem"],
  ["--font-x-large", "1.25rem"],
] as const;

/** The kit's spacing steps in px, when the feed doesn't send its own. */
export const DEFAULT_SPACING = [2, 4, 6, 8, 12, 16, 24, 32, 48, 64];

/**
 * Where a size was set by hand to a token its px value doesn't fall into.
 * Keyed by the rule's selector and the property.
 */
const FONT_EXCEPTIONS: Record<string, string> = {
  ":root --control-font-size": "--font-small",
  // A card's title matches the section headings beside it (16px, bold); the
  // kit's 12px would put it at the card's body size, and 20px outranked them.
  ":root .card --card-font-size": "--font-large",
};

/** Properties that set a text size (and a badge's icon, sized as its text). */
const FONT_PROPERTY = /(?:^|-)(?:font-size|body-size)$|^--badge-icon-size$/;
/** Properties that set space around or between things. */
const SPACE_PROPERTY =
  /(?:^|-)(?:padding|margin|gap|row-gap|column-gap|inset|top|right|bottom|left)(?:-[a-z]+)?$/;
/** Not space, even when the name says top or left: lines, corners and sizes. */
const NOT_SPACE = /border|radius|outline|shadow|ring|width|height|size|offset/;
const PX = /(-?\d*\.?\d+)px\b/g;
const SINGLE_PX = /^\s*(\d*\.?\d+)px\s*$/;
const RULE = /([^{}]+)\{([^{}]*)\}/g;
const DECLARATION = /((?:--)?[a-z][\w-]*)(\s*:\s*)([^;{}]+);/g;

const rem = (px: number) =>
  px === 0 ? "0" : `${Number((px / 16).toFixed(4))}rem`;

/** The font token for a text size in px. */
export const fontToken = (px: number): string | null => {
  if (px <= 12) {
    return "--font-small";
  }
  if (px <= 14) {
    return "--font-medium";
  }
  if (px <= 21) {
    return "--font-large";
  }
  return null;
};

const spaceValue = (value: string, spacing: number[]) =>
  value.replace(PX, (_, n: string) => {
    const px = Number(n);
    if (px === 0) {
      return "0";
    }
    const step = spacing.indexOf(Math.abs(px));
    if (step < 0) {
      return rem(px);
    }
    const token = `var(--space-${step + 1})`;
    return px < 0 ? `calc(-1 * ${token})` : token;
  });

const convert = (
  selector: string,
  property: string,
  value: string,
  spacing: number[]
) => {
  if (FONT_PROPERTY.test(property)) {
    const single = SINGLE_PX.exec(value);
    if (single) {
      const token =
        FONT_EXCEPTIONS[`${selector} ${property}`] ??
        fontToken(Number(single[1]));
      if (token) {
        return `var(${token})`;
      }
    }
  }
  if (SPACE_PROPERTY.test(property) && !NOT_SPACE.test(property)) {
    return spaceValue(value, spacing);
  }
  return value.replace(PX, (_, n: string) => rem(Number(n)));
};

/** Every declaration of the stylesheet in tokens and rem. */
export const tokenize = (css: string, spacing = DEFAULT_SPACING): string =>
  css.replace(RULE, (_rule, rawSelector: string, body: string) => {
    const selector = rawSelector.trim().split("\n").at(-1)?.trim() ?? "";
    const next = body.replace(
      DECLARATION,
      (_d, property: string, colon: string, value: string) =>
        `${property}${colon}${convert(selector, property, value, spacing)};`
    );
    return `${rawSelector}{${next}}`;
  });

/** The token definitions, for the stylesheet's :root. */
export const tokenDefinitions = (spacing = DEFAULT_SPACING): string[] => [
  ...FONT_TOKENS.map(([name, value]) => `  ${name}: ${value};`),
  ...spacing.map((px, i) => `  --space-${i + 1}: ${rem(px)};`),
];
