import {
  COVER_STYLE,
  type CoverColors,
  coverColorsFrom,
  coverSize,
  isCoverColor,
} from "../../../config/coverScene";
import type { StudioValues } from "../types";

/**
 * The maker's settings, kept flat like every Studio tool's so they save as a
 * preset (PresetBar) and come back as they were left. An empty color means
 * the brand's own.
 */

export const COVER_TOOL_ID = "story-covers";

export const COVER_DEFAULTS: StudioValues = {
  accent: "",
  count: 2,
  ground: "",
  main: "",
  second: "",
  size: "cover",
  style: COVER_STYLE,
};

export const COLOR_PARTS = [
  { key: "main", label: "Main" },
  { key: "second", label: "Second" },
  { key: "accent", label: "Accent" },
  { key: "ground", label: "Ground" },
] as const satisfies readonly { key: keyof CoverColors; label: string }[];

/** The colors in use: each one picked, or the brand's where none is. */
export const colorsIn = (
  values: StudioValues,
  palette: readonly string[]
): CoverColors => {
  const own = coverColorsFrom(palette);
  const used = (key: keyof CoverColors): string => {
    const picked = values[key];
    return isCoverColor(picked) ? picked : own[key];
  };
  return {
    accent: used("accent"),
    ground: used("ground"),
    main: used("main"),
    second: used("second"),
  };
};

export const sizeIn = (values: StudioValues) => coverSize(values.size);

export const styleIn = (values: StudioValues): string =>
  typeof values.style === "string" && values.style.trim()
    ? values.style
    : COVER_STYLE;

/** How many to make at once. */
export const COUNTS = [1, 2, 4] as const;

export const countIn = (values: StudioValues): number =>
  COUNTS.find((n) => n === Number(values.count)) ?? 1;
