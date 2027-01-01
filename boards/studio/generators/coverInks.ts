import { coverColorsFrom } from "../../../config/coverScene";
import type { StudioParam, StudioValues } from "../types";

/**
 * A Cover Pattern's colors: what each setting stands for, and how they are
 * shared out. One color is the ground, and the accent is used sparingly.
 */

export type Part = "accent" | "ground" | "main" | "paper" | "second";

const PAPER = "#f7f7f2";
const HEX6 = /^#[0-9a-f]{6}$/i;

const channels = (hex: string): number[] =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

const brightness = (hex: string): number =>
  channels(hex).reduce((sum, c) => sum + c, 0);

/** The brand's lightest color, for the drawings that are nearly white. */
const paperFrom = (palette: readonly string[]): string =>
  palette
    .filter((hex) => HEX6.test(hex) && brightness(hex) > 690)
    .sort((a, b) => brightness(a) - brightness(b))[0] ?? PAPER;

/** A deeper tone of a color, for a side that faces away. */
export const deeper = (hex: string, share: number): string =>
  HEX6.test(hex)
    ? `#${channels(hex)
        .map((c) =>
          Math.round(c * (1 - share))
            .toString(16)
            .padStart(2, "0")
        )
        .join("")}`
    : hex;

const brandColor = (part: Part, palette: readonly string[]): string =>
  part === "paper" ? paperFrom(palette) : coverColorsFrom(palette)[part];

export const inkParam = (part: Part, label: string): StudioParam => ({
  auto: (_values, palette) => brandColor(part, palette),
  default: "",
  key: part,
  label,
  type: "color",
});

export interface Inks {
  /** The color that stands out, used once or a few times. */
  accent: string;
  ground: string;
  /** What is drawn on a page: a color that shows on `sheet`. */
  mark: string;
  /** Each color on the ground, and how often it is used. */
  shares: [string, number][];
  /** What a page is made of: the paper, or the main color on paper. */
  sheet: string;
  /** A page's side: the color of its writing, or a deeper one on that ground. */
  side: string;
  /** The colors shapes take, the most used first. None is the ground. */
  solid: string[];
}

export const inksOf = (v: StudioValues, palette: readonly string[]): Inks => {
  const used = (part: Part) => String(v[part] || brandColor(part, palette));
  const [accent, dark, main, paper, second] = [
    used("accent"),
    used("ground"),
    used("main"),
    used("paper"),
    used("second"),
  ];
  const under: Record<string, string> = { main, paper, second };
  const ground = under[String(v.on)] ?? dark;
  const open = [main, second, paper, dark].filter((c) => c !== ground);
  const [sheet, mark] = ground === paper ? [main, paper] : [paper, main];
  const shares: [string, number][] = [
    [main, 4],
    [second, 4],
    [accent, 1],
    [paper, 2.5],
    [dark, 1.5],
  ];
  // White sides would be lost on a white ground, and gray ones a color more.
  const shaded = ground === paper ? sheet : mark;
  return {
    accent,
    ground,
    mark,
    shares: shares.filter(([color]) => color !== ground),
    sheet,
    side: mark === ground ? deeper(shaded, 0.35) : mark,
    // On a dark ground, three colors; the dark joins in on the others.
    solid: [...new Set(open)],
  };
};
