import { type CoverModel, coverModel } from "../../../config/coverModels";
import {
  COVER_STYLE,
  COVER_STYLE_SVG,
  type CoverColors,
  coverColorsFrom,
  coverSize,
  isCoverColor,
  isPictureColor,
  type NamedColor,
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
  flipped: "",
  ground: "",
  main: "",
  model: "gpt",
  second: "",
  size: "cover",
  style: "",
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

export const modelIn = (values: StudioValues): CoverModel =>
  coverModel(values.model);

/** How this model is told to draw when nobody has changed the words. */
export const usualStyle = (model: CoverModel): string =>
  model.format === "svg" ? COVER_STYLE_SVG : COVER_STYLE;

/** The style's words: the ones written, or the model's usual ones. */
export const styleIn = (values: StudioValues): string => {
  const own = typeof values.style === "string" ? values.style.trim() : "";
  return own && own !== COVER_STYLE && own !== COVER_STYLE_SVG
    ? own
    : usualStyle(modelIn(values));
};

/**
 * The brand colors turned on or off by hand, as hex. Kept as what differs
 * from the usual (every color but the ones for errors and warnings), so
 * another brand starts from its own usual.
 */
const flippedIn = (values: StudioValues): string[] =>
  typeof values.flipped === "string"
    ? values.flipped.split(",").filter(isCoverColor)
    : [];

/** Whether the picture may use this brand color. */
export const isColorOn = (values: StudioValues, color: NamedColor): boolean =>
  isPictureColor(color) !== flippedIn(values).includes(color.value);

export const flipColor = (values: StudioValues, hex: string): StudioValues => {
  const flipped = flippedIn(values);
  return {
    ...values,
    flipped: (flipped.includes(hex)
      ? flipped.filter((other) => other !== hex)
      : [...flipped, hex]
    ).join(","),
  };
};

/** The brand colors in use, as hex. */
export const brandColorsIn = (
  values: StudioValues,
  palette: readonly NamedColor[]
): string[] => [
  ...new Set(palette.filter((c) => isColorOn(values, c)).map((c) => c.value)),
];

/** How many to make at once. */
export const COUNTS = [1, 2, 4] as const;

export const countIn = (values: StudioValues): number =>
  COUNTS.find((n) => n === Number(values.count)) ?? 1;
