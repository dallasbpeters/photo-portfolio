/**
 * The kit's spacing as tokens, as Pretext's export does (apps/pretext/
 * scripts/kitTokens.ts): the kit's spacing steps become --space-1 …
 * --space-n, every padding, margin and gap in the kit's components that
 * falls on a step uses its token, and every other px is written in rem.
 * Font sizes are left as the kit has them: the Wire is set at the board's.
 *
 * Pure: no Node or browser globals.
 */

/** The kit's steps in px, when the feed sends none. */
export const DEFAULT_SPACING = [8, 10, 15, 19, 20, 22, 32, 46];

/** Properties that set space around or between things. */
const SPACE_PROPERTY =
  /(?:^|-)(?:padding|margin|gap|row-gap|column-gap|inset|top|right|bottom|left)(?:-[a-z]+)?$/;
/** Not space, even when the name says top or left: lines, corners and sizes. */
const NOT_SPACE = /border|radius|outline|shadow|ring|width|height|size|offset/;
const PX = /(-?\d*\.?\d+)px\b/g;
const RULE = /([^{}]+)\{([^{}]*)\}/g;
const DECLARATION = /((?:--)?[a-z][\w-]*)(\s*:\s*)([^;{}]+);/g;

export const rem = (px: number) =>
  px === 0 ? "0" : `${Number((px / 16).toFixed(4))}rem`;

const spaceValue = (value: string, spacing: readonly number[]) =>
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
  property: string,
  value: string,
  spacing: readonly number[]
) =>
  SPACE_PROPERTY.test(property) && !NOT_SPACE.test(property)
    ? spaceValue(value, spacing)
    : value.replace(PX, (_, n: string) => rem(Number(n)));

/** Every declaration of the stylesheet with spacing tokens and rem. */
export const tokenize = (
  css: string,
  spacing: readonly number[] = DEFAULT_SPACING
): string =>
  css.replace(RULE, (_rule, selector: string, body: string) => {
    const next = body.replace(
      DECLARATION,
      (_d, property: string, colon: string, value: string) =>
        `${property}${colon}${convert(property, value, spacing)};`
    );
    return `${selector}{${next}}`;
  });

/** The spacing tokens, for the stylesheet's :root. */
export const spacingTokens = (
  spacing: readonly number[] = DEFAULT_SPACING
): string[] => spacing.map((px, i) => `  --space-${i + 1}: ${rem(px)};`);
