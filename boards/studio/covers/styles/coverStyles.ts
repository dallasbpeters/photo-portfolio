import {
  type CoverColors,
  isCoverColor,
  MAX_COVER_STYLE,
} from "../../../../config/coverScene";
import type { StudioPreset } from "../../presets";
import type { StudioValues } from "../../types";

/**
 * A style of one's own: how covers are drawn, in words, with the picture it
 * was read from. Saved the way any Studio tool's settings are (presets.ts),
 * under a name of its own, so it is there on every computer.
 */

export const STYLE_TOOL_ID = "cover-style";

export interface CoverStyle {
  /** The picture's own colors, where they could be measured. */
  colors: CoverColors | null;
  /** Null until it is saved. */
  id: string | null;
  name: string;
  /** Where the picture is, or none. */
  picture: string;
  style: string;
  /** Drawn in the picture's colors, and not in the brand's. */
  usesColors: boolean;
}

const PARTS = [
  "accent",
  "ground",
  "main",
  "second",
] as const satisfies readonly (keyof CoverColors)[];

const text = (value: unknown): string =>
  typeof value === "string" ? value : "";

const colorsIn = (values: StudioValues): CoverColors | null => {
  const { accent, ground, main, second } = values;
  return isCoverColor(accent) &&
    isCoverColor(ground) &&
    isCoverColor(main) &&
    isCoverColor(second)
    ? { accent, ground, main, second }
    : null;
};

export const styleOf = ({ id, name, values }: StudioPreset): CoverStyle => ({
  colors: colorsIn(values),
  id,
  name,
  picture: text(values.picture),
  style: text(values.style),
  usesColors: values.usesColors === true,
});

export const valuesOf = (style: CoverStyle): StudioValues => ({
  ...style.colors,
  picture: style.picture,
  style: style.style.trim().slice(0, MAX_COVER_STYLE),
  usesColors: style.usesColors && style.colors !== null,
});

/** Whether the colors set now are the ones a style brought with it. */
const areFrom = (values: StudioValues, style: CoverStyle): boolean => {
  const { colors } = style;
  return colors !== null && PARTS.every((key) => values[key] === colors[key]);
};

/**
 * The maker's settings with a style in use, or the usual one for null. Colors
 * picked by hand stay. Colors another style brought leave with it.
 */
export const withStyle = (
  values: StudioValues,
  style: CoverStyle | null,
  others: readonly CoverStyle[]
): StudioValues => {
  const brought = others.some((one) => one.usesColors && areFrom(values, one));
  const none = { accent: "", ground: "", main: "", second: "" };
  return {
    ...values,
    ...(brought ? none : {}),
    ...(style?.usesColors ? style.colors : {}),
    style: style?.style.trim() ?? "",
  };
};

/** Whether covers are drawn in this style now. */
export const isInUse = (values: StudioValues, style: CoverStyle): boolean =>
  text(values.style).trim() === style.style.trim();
