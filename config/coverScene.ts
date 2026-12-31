import { describeColor } from "./colorWords.ts";

/**
 * Story covers: one idea drawn as one picture, for the top of a story.
 *
 * What the maker (boards/studio/covers), its page in the admin and the server
 * (api/_lib/coverImage.ts) share: the sizes, the look, how a brand's palette
 * becomes four parts in a picture, and the prompt.
 *
 * The look is its own text rather than the brand kit's artwork rules. A kit's
 * rules are about its interface art, and one that bans gradients and grain
 * would flatten exactly what makes these covers.
 */

/** The model that draws a cover from words, and the one that takes pictures. */
export const COVER_MODEL = "openai/gpt-image-2.6/sunburst/text-to-image";
export const COVER_EDIT_MODEL = "openai/gpt-image-2.6/sunburst/edit";
export const COVER_MODEL_NAME = "GPT Image 2.6 Sunburst";

export interface CoverSize {
  /**
   * What one picture costs in US cents, low to high: fal's list price for the
   * picture at high quality, and room for the thinking it bills on top.
   */
  cents: readonly [number, number];
  /** In pixels: fal wants both sides to be multiples of 16. */
  h: number;
  id: string;
  label: string;
  w: number;
}

export const COVER_SIZES: readonly CoverSize[] = [
  { cents: [6, 9], h: 1440, id: "cover", label: "Story cover 16:9", w: 2560 },
  { cents: [4, 8], h: 1008, id: "link", label: "Link preview 1.91:1", w: 1920 },
  { cents: [11, 14], h: 2048, id: "square", label: "Square post", w: 2048 },
  { cents: [5, 9], h: 1360, id: "portrait", label: "Portrait 4:5", w: 1088 },
  { cents: [6, 9], h: 2560, id: "story", label: "Story 9:16", w: 1440 },
];

const [FIRST_SIZE] = COVER_SIZES;

export const coverSize = (id: unknown): CoverSize =>
  COVER_SIZES.find((size) => size.id === id) ?? (FIRST_SIZE as CoverSize);

/** Sending a picture along is billed too: about this much more, in cents. */
const REFERENCE_CENTS = 3;

/** "about 12 to 18¢", for this many pictures. */
export const coverCost = (
  size: CoverSize,
  count: number,
  withPicture = false
): string => {
  const extra = withPicture ? REFERENCE_CENTS : 0;
  const [low, high] = size.cents;
  return `about ${low * count} to ${(high + extra) * count}¢`;
};

/** The most pictures one press may make. */
export const MAX_COVERS = 4;

export const MAX_COVER_IDEA = 800;
export const MAX_COVER_STYLE = 1200;

/** How every cover is drawn. Editable in the maker, and saved with its settings. */
export const COVER_STYLE =
  "Crisp simplified shapes filled with soft airbrushed shading and fine film grain, like a modern magazine illustration. Not a photo, not glossy 3D. Thin pale edges, and a few hairline guide lines on the ground. Large calm shapes that still read at thumbnail size.";

/** What never belongs in a cover, whatever the style says. */
const NEVER =
  "No words, letters, numbers, logos, brackets, screens, app windows, icons or envelopes. No gradient, glow or vignette in the corners.";

/** The four parts a cover's colors play. */
export interface CoverColors {
  /** The one small thing that carries the idea. */
  accent: string;
  /** The flat ground behind everything. */
  ground: string;
  /** The two colors the shapes are drawn in. */
  main: string;
  second: string;
}

/** For no brand, and for the parts a palette can't fill. */
const FALLBACK: CoverColors = {
  accent: "#f2c230",
  ground: "#1d2320",
  main: "#1f4fd8",
  second: "#3fb58f",
};

const HEX6 = /^#[0-9a-f]{6}$/i;

export const isCoverColor = (value: unknown): value is string =>
  typeof value === "string" && HEX6.test(value);

interface Shade {
  hex: string;
  hue: number;
  light: number;
  strong: number;
}

const shadeOf = (hex: string): Shade => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(
    (i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255
  );
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const span = max - min;
  const light = (max + min) / 2;
  if (span === 0) {
    return { hex, hue: 0, light, strong: 0 };
  }
  let turn = (r - g) / span + 4;
  if (max === r) {
    turn = (g - b) / span + 6;
  } else if (max === g) {
    turn = (b - r) / span + 2;
  }
  return {
    hex,
    hue: (turn * 60) % 360,
    light,
    strong: span / (1 - Math.abs(2 * light - 1)),
  };
};

/** How far apart two hues are, round the wheel. */
const hueGap = (a: number, b: number): number => {
  const gap = Math.abs(a - b) % 360;
  return Math.min(gap, 360 - gap);
};

const YELLOW = 50;
const DARKEST_GROUND = 0.2;

/** Dark enough to be a ground: the lightest of those, so shapes can sit on it. */
const groundFrom = (shades: readonly Shade[]): string | undefined =>
  shades
    .filter((s) => s.light <= DARKEST_GROUND)
    .sort((a, b) => b.light - a.light)[0]?.hex;

/** The brand's yellow, or the warm color nearest to it. */
const accentFrom = (vivid: readonly Shade[]): Shade | undefined =>
  vivid
    .filter((s) => hueGap(s.hue, YELLOW) <= 35)
    .sort((a, b) => hueGap(a.hue, YELLOW) - hueGap(b.hue, YELLOW))[0];

/** Greens to blues: the cool half the shapes are drawn in. */
const isCool = (s: Shade): boolean => s.hue >= 90 && s.hue <= 250;

/**
 * A palette dealt out into a cover's parts: a dark ground, two cool colors
 * that differ, and one warm accent. Kit order decides ties, since a brand
 * lists its main color first. A brand with no cool colors uses what it has.
 */
export const coverColorsFrom = (palette: readonly string[]): CoverColors => {
  const shades = palette.filter(isCoverColor).map(shadeOf);
  const vivid = shades.filter(
    (s) => s.strong >= 0.4 && s.light >= 0.25 && s.light <= 0.7
  );
  const accent = accentFrom(vivid);
  const rest = vivid.filter((s) => s.hex !== accent?.hex);
  const mains = [...rest.filter(isCool), ...rest.filter((s) => !isCool(s))];
  const [main] = mains;
  const second = main
    ? mains.find((s) => hueGap(s.hue, main.hue) >= 25)
    : undefined;
  return {
    accent: accent?.hex ?? FALLBACK.accent,
    ground: groundFrom(shades) ?? FALLBACK.ground,
    main: main?.hex ?? FALLBACK.main,
    second: second?.hex ?? FALLBACK.second,
  };
};

export interface NamedColor {
  name: string;
  value: string;
}

/** Names that say what a color is for, not what it looks like. */
const JOB_NAME =
  /^(accent|background|border|dark|error|field|info|ink|light|muted|neutral|primary|secondary|success|surface|text|warning)\b/i;

/**
 * A color in words, since a hex code in a prompt gets lettered onto the
 * picture (config/colorWords.ts). The brand's own name for it comes first
 * when that name is a color ("Mint"), as it is truer than a measured one.
 */
export const colorInWords = (
  hex: string,
  palette: readonly NamedColor[] = []
): string => {
  const words = describeColor(hex) ?? "neutral";
  const name = palette
    .find((entry) => entry.value.toLowerCase() === hex.toLowerCase())
    ?.name.trim()
    .toLowerCase();
  return name && !JOB_NAME.test(name) && !words.includes(name)
    ? `${name} (${words})`
    : words;
};

/** The whole prompt for one cover: the scene, the look, the colors, the nevers. */
export const coverPrompt = ({
  colors,
  palette = [],
  scene,
  size,
  style = COVER_STYLE,
}: {
  colors: CoverColors;
  palette?: readonly NamedColor[];
  scene: string;
  size: CoverSize;
  style?: string;
}): string => {
  const say = (hex: string) => colorInWords(hex, palette);
  const shape = size.w > size.h ? "wide" : "tall";
  return [
    `Editorial cover illustration, ${size.w === size.h ? "square" : shape} format. ${style.trim() || COVER_STYLE}`,
    scene.trim(),
    `The shapes are ${say(colors.main)} and ${say(colors.second)}, with their own darker and lighter tones. One small thing carries the idea: it is ${say(colors.accent)}, and nothing else in the picture is. The ground is one flat, even ${say(colors.ground)}. No other colors.`,
    NEVER,
  ].join("\n\n");
};

/** Put before the prompt when a picture is sent to set the style. */
export const MATCH_STYLE =
  "The attached picture shows only how to draw: take its shading, grain, line and finish. Draw a different scene, not a copy of it.";

/** The prompt for changing a cover that is nearly right. */
export const changePrompt = (words: string): string =>
  `Change this illustration: ${words.trim()}\n\nKeep everything else as it is: the composition, the colors, the shading and the grain. ${NEVER}`;
