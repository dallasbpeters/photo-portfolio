import type { CoverColors } from "../../../../config/coverScene";

/**
 * A theme's colors: the brand's four, and its ink and paper, dealt out as
 * grounds with what reads on each. A theme never names a color of its own, so
 * it takes any brand's.
 */

export interface Tone {
  ground: string;
  /** Lines and drawings. */
  line: string;
  /** The one small thing in another color. */
  pop: string;
  words: string;
}

const CHANNELS = [1, 3, 5];
const LUMA = [0.2126, 0.7152, 0.0722];

/** How light a color looks, 0 to 1 (WCAG relative luminance). */
export const lightOf = (hex: string): number =>
  CHANNELS.reduce((sum, at, i) => {
    const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    const linear = c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    return sum + linear * (LUMA[i] ?? 0);
  }, 0);

export const contrast = (a: string, b: string): number => {
  const [high = 1, low = 0] = [lightOf(a), lightOf(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

export interface ToneAsk {
  colors: CoverColors;
  ink: string;
  paper: string;
}

/** Below this, a line drawn in one color on another is hard to make out. */
const LINE_CONTRAST = 2.4;

const toneOn = (
  ground: string,
  ask: ToneAsk,
  line: string,
  pop: string
): Tone => {
  const words =
    contrast(ground, ask.ink) >= contrast(ground, ask.paper)
      ? ask.ink
      : ask.paper;
  return {
    ground,
    line: contrast(line, ground) >= LINE_CONTRAST ? line : words,
    pop: contrast(pop, ground) >= 1.5 ? pop : words,
    words,
  };
};

/** The five grounds, in the order a series runs through them. */
export const tonesOf = (ask: ToneAsk): Tone[] => {
  const { accent, ground, main, second } = ask.colors;
  return [
    toneOn(main, ask, accent, accent),
    toneOn(ask.paper, ask, main, second),
    toneOn(accent, ask, ask.ink, main),
    toneOn(ground, ask, second, accent),
    toneOn(second, ask, ask.ink, accent),
  ];
};

/**
 * The colors for a picture that stands on one of the grounds: the ground's
 * own color goes behind it, and never into it, where it would disappear.
 */
export const colorsOn = (colors: CoverColors, ground: string): CoverColors => {
  const unlessGround = (color: string) =>
    color === ground ? colors.ground : color;
  return {
    accent: unlessGround(colors.accent),
    ground,
    main: unlessGround(colors.main),
    second: unlessGround(colors.second),
  };
};

/**
 * The colors for a picture that fills its frame: another of the grounds
 * behind it, so it stands apart from the cover and not every one is dark.
 */
export const pictureColors = (
  ask: ToneAsk,
  tone: number,
  { alone, inks }: { alone: boolean; inks?: 1 | 2 }
): CoverColors => {
  const tones = tonesOf(ask);
  const at = tones[(tone + (alone ? 0 : 2)) % tones.length];
  if (!at) {
    return ask.colors;
  }
  const colors = colorsOn(ask.colors, at.ground);
  if (!inks) {
    return colors;
  }
  const second = at.pop === at.line ? at.words : at.pop;
  return {
    accent: inks === 1 ? at.line : second,
    ground: at.ground,
    main: at.line,
    second: inks === 1 ? at.line : second,
  };
};

/** A color part of the way from one to another. */
export const mix = (from: string, to: string, t: number): string =>
  `#${CHANNELS.map((at) => {
    const [a, b] = [from, to].map((hex) =>
      Number.parseInt(hex.slice(at, at + 2), 16)
    );
    return Math.round((a ?? 0) + ((b ?? 0) - (a ?? 0)) * t)
      .toString(16)
      .padStart(2, "0");
  }).join("")}`;
