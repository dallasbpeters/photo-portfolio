import { describeColor } from "./colorWords.ts";
import { cutWords, type Shape } from "./coverShapes.ts";
import { coverTemplate } from "./coverTemplates.ts";
import type { SafeZone } from "./socialSizes.ts";

/**
 * Story covers: one idea drawn as one picture, for the top of a story.
 *
 * What the maker (boards/studio/covers), its page in the admin and the server
 * (api/_lib/coverImage.ts) share: the sizes, the look, how a brand's palette
 * becomes four parts in a picture, and the prompt. Which models draw them is
 * in config/coverModels.ts.
 *
 * The look is its own text rather than the brand kit's artwork rules: a kit's
 * rules are about its interface art, and a cover is a picture of a scene.
 */

export interface CoverSize {
  /**
   * What one picture costs in US cents with GPT Image, low to high: fal's list
   * price at high quality, and room for the thinking it bills on top.
   */
  cents: readonly [number, number];
  /** Who it is for: a network, or "Print" (config/coverTemplates.ts). */
  group?: string;
  /** In pixels. */
  h: number;
  id: string;
  /** A print's size as it is cut. */
  inches?: { h: number; w: number };
  label: string;
  /** Where the network crops it or covers it. */
  safe?: SafeZone;
  w: number;
}

/** The covers' own sizes, each one a shape GPT Image draws as it is. */
export const COVER_SIZES: readonly CoverSize[] = [
  { cents: [6, 9], h: 1440, id: "cover", label: "Story cover 16:9", w: 2560 },
  { cents: [4, 8], h: 1008, id: "link", label: "Link preview 1.91:1", w: 1920 },
  { cents: [11, 14], h: 2048, id: "square", label: "Square post", w: 2048 },
  { cents: [5, 9], h: 1360, id: "portrait", label: "Portrait 4:5", w: 1088 },
  { cents: [6, 9], h: 2560, id: "story", label: "Story 9:16", w: 1440 },
];

const [FIRST_SIZE] = COVER_SIZES;

export const coverSize = (id: unknown): CoverSize =>
  COVER_SIZES.find((size) => size.id === id) ??
  coverTemplate(id) ??
  (FIRST_SIZE as CoverSize);

/** The most pictures one press may make. */
export const MAX_COVERS = 4;

export const MAX_COVER_IDEA = 1200;
export const MAX_COVER_STYLE = 1200;

/**
 * How every cover is drawn, by every model. Editable in the maker, and saved
 * with its settings. Flat shapes suit an SVG as well as a picture, so there is
 * one look and not one for each.
 *
 * It says nothing about what things are in the picture. It used to say how the
 * writing on a page looks, and a page turned up in every cover.
 */
export const COVER_STYLE =
  "Flat geometric vector illustration, like a technical drawing printed in three inks. Every shape is one solid flat color with crisp edges: no shading, gradient, grain, texture, glow or soft shadow. Depth comes only from drawing: isometric or one-point perspective, and solid darker side faces. Even hairline outlines, one thin weight everywhere. Everything is reduced to a few exact geometric shapes but easy to recognize at a glance. Every empty area stays empty and is filled with the flat ground color. Huge forms, strongly symmetrical or on one clear diagonal, cropped by the edges. One strong focal point and one large calm area. Exact and still.";

/** The usual look when what is asked for is a photo: a photo. */
export const PHOTO_STYLE =
  "A real editorial photograph, not an illustration: natural light from one side, true skin and materials, sharp on the subject and calm behind it. Honest and unposed, never a stock photo.";

/**
 * What goes along with every style: what is in the picture is for the scene to
 * say, and nobody else.
 */
const SUBJECT =
  "What the scene below names is the whole picture. Draw it, large and clear, and add nothing to it: no extra objects, props, furniture or floor pattern. Never any laboratory equipment, glassware or safety goggles.";

/** Things models put in by themselves, each left out until a scene asks. */
const UNASKED: readonly { says: string; unless: RegExp }[] = [
  {
    says: "paper, notebooks or documents",
    unless:
      /\b(books?|cards?|documents?|files?|folders?|forms?|letters?|notebooks?|notes?|pages?|papers?|reports?|sheets?|writing)\b/i,
  },
  {
    says: "laptops, tablets, phones or screens",
    unless:
      /\b(computers?|desktops?|devices?|laptops?|monitors?|phones?|screens?|tablets?|typing)\b/i,
  },
  {
    says: "charts, bars or tables of cells",
    unless: /\b(bars?|cells?|charts?|graphs?|grids?|rows?|tables?)\b/i,
  },
  {
    says: "app windows, icons or envelopes",
    unless: /\b(envelopes?|icons?|windows?)\b/i,
  },
];

const unasked = (scene: string): string => {
  const out = UNASKED.filter(({ unless }) => !unless.test(scene));
  return out.length > 0
    ? `The scene doesn't ask for these, so there are none: ${out.map(({ says }) => says).join("; ")}.`
    : "";
};

/** What never belongs in a cover, whatever the style says. */
const NEVER =
  "No words, letters, numbers, logos or brackets. No gradient, glow or vignette in the corners.";

/** Whether what was asked for is a photo, and not a thing with one in it. */
const ASKS_FOR_PHOTO =
  /\bphoto(?:s|graphs?|graphic|graphy)?\b(?!\s+(?:albums?|books?|frames?))/i;

/** Whether a style is a photograph: it says so in its first sentence. */
const IS_PHOTO = /^[^.:]*\bphotograph\b/i;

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

/** What the brand calls a color. */
const nameOf = (
  hex: string,
  palette: readonly NamedColor[]
): string | undefined =>
  palette
    .find((entry) => entry.value.toLowerCase() === hex.toLowerCase())
    ?.name.trim()
    .toLowerCase();

/**
 * A color in words (config/colorWords.ts). The brand's own name for it comes
 * first when that name is a color ("Mint"), as it is truer than a measured one.
 */
export const colorInWords = (
  hex: string,
  palette: readonly NamedColor[] = []
): string => {
  const words = describeColor(hex) ?? "neutral";
  const name = nameOf(hex, palette);
  return name && !JOB_NAME.test(name) && !words.includes(name)
    ? `${name} (${words})`
    : words;
};

/**
 * "mint (soft green, #00ab8c)": the brand's name for it, and its value. A name
 * that says what the color is for goes after the words that say how it looks:
 * "near-black (muted ink, #2c312b)".
 */
const colorWithValue = (
  hex: string,
  palette: readonly NamedColor[]
): string => {
  const said = colorInWords(hex, palette);
  if (said.endsWith(")")) {
    return `${said.slice(0, -1)}, ${hex})`;
  }
  const name = nameOf(hex, palette);
  return name && !said.includes(name)
    ? `${said} (${name}, ${hex})`
    : `${said} (${hex})`;
};

/** Colors a brand keeps for messages in an interface, not for pictures. */
const STATUS_COLOR =
  /^(alert|danger|destructive|error|failure|info|success|warning)\b/i;

/** Whether a brand color is one pictures use, until someone says otherwise. */
export const isPictureColor = (color: NamedColor): boolean =>
  isCoverColor(color.value) && !STATUS_COLOR.test(color.name.trim());

/** More than this and the list crowds out the scene. */
const MAX_LISTED_COLORS = 20;

/** Above this a ground is a white or near it, and is not told to be otherwise. */
const WHITE_GROUND = 0.9;

/**
 * The ground, said as where it goes and not only what it is: told just its
 * color, a model leaves the empty parts white, like the paper of a drawing.
 */
const groundWords = (ground: string, said: string): string =>
  [
    `The ground is everything behind and around the shapes, out to all four edges: one flat, even ${said}.`,
    shadeOf(ground).light < WHITE_GROUND
      ? "Fill every empty area with it. No part of the ground is white or bare paper."
      : "",
  ]
    .filter(Boolean)
    .join(" ");

/** What the model is told about color: the four parts, then the whole brand. */
const colorWords = (
  colors: CoverColors,
  palette: readonly NamedColor[],
  photo: boolean
): string => {
  const say = (hex: string) => colorWithValue(hex, palette);
  const parts = new Set(Object.values(colors).map((hex) => hex.toLowerCase()));
  const others = [...new Set(palette.map((entry) => entry.value.toLowerCase()))]
    .filter((hex) => isCoverColor(hex) && !parts.has(hex))
    .slice(0, MAX_LISTED_COLORS);
  if (photo) {
    return [
      `Skin, hair and natural materials keep their real colors. Clothes, furniture and the background are styled in the brand's: ${say(colors.main)}, ${say(colors.second)} and ${say(colors.ground)}, with a little ${say(colors.accent)}.`,
      "The codes are there to match the colors exactly: never write them in the picture.",
    ].join(" ");
  }
  const inks = [...new Set([colors.main, colors.second, colors.accent])];
  if (inks.length < 3) {
    const only =
      inks.length === 1
        ? `It is drawn in one color only: ${say(colors.main)}. No second color, and no lighter or darker tone of it.`
        : `It is drawn in two colors only: ${inks.map(say).join(" and ")}. No other tone of either.`;
    return [
      only,
      groundWords(colors.ground, say(colors.ground)),
      "The codes are there to mix the colors exactly: never write them in the picture.",
    ].join(" ");
  }
  return [
    `The shapes are ${say(colors.main)} and ${say(colors.second)}, with their own darker and lighter tones. The accent is ${say(colors.accent)}: it goes on one small part of what is already there. Never add a thing to carry it.`,
    groundWords(colors.ground, say(colors.ground)),
    others.length > 0
      ? `The brand's other colors, for small supporting details only: ${others.map(say).join("; ")}.`
      : "",
    "Use no color that isn't named here. The codes are there to mix the colors exactly: never write them in the picture.",
  ]
    .filter(Boolean)
    .join(" ");
};

/** The whole prompt for one cover: the scene, the look, the colors, the nevers. */
export const coverPrompt = ({
  colors,
  drawn,
  palette = [],
  scene,
  size,
  style = COVER_STYLE,
}: {
  colors: CoverColors;
  /** The shape the model draws, where that isn't the size's own. */
  drawn?: Shape;
  /** The brand's colors by name: every one the picture may use. */
  palette?: readonly NamedColor[];
  scene: string;
  size: CoverSize;
  style?: string;
}): string => {
  const made = drawn ?? size;
  const shape = made.w > made.h ? "wide" : "tall";
  const usual = style.trim() || COVER_STYLE;
  const wanted = ASKS_FOR_PHOTO.test(scene);
  const look = wanted && usual === COVER_STYLE ? PHOTO_STYLE : usual;
  const photo = IS_PHOTO.test(look);
  return [
    `Editorial cover ${photo ? "photograph" : "illustration"}, ${made.w === made.h ? "square" : shape} format${photo ? "" : `, on a solid ${colorWithValue(colors.ground, palette)} ground`}. ${look}`,
    SUBJECT,
    scene.trim(),
    wanted && !photo
      ? "The scene may call it a photo. It is still drawn exactly as said above."
      : "",
    unasked(scene),
    drawn ? cutWords(drawn, size) : "",
    colorWords(colors, palette, photo),
    NEVER,
  ]
    .filter(Boolean)
    .join("\n\n");
};

/** What each picture sent along is for, in the order they are sent. */
export const referenceWords = (
  references: readonly { use: "style" | "subject" }[]
): string =>
  references
    .map(({ use }, i) =>
      use === "style"
        ? `Attached picture ${i + 1} shows only how to draw: take its line, shapes, perspective and finish. Its objects and its colors stay out: draw the scene below, not a copy of it.`
        : `Attached picture ${i + 1} shows something to put in the scene: keep what it is and its shape, redrawn in this illustration's style and colors.`
    )
    .join("\n");

/** The same for a change. The illustration to change is the first picture. */
const changeWords = (
  references: readonly { use: "style" | "subject" }[]
): string =>
  [
    "Attached picture 1 is the illustration to change.",
    ...references.map(({ use }, i) =>
      use === "style"
        ? `Attached picture ${i + 2} shows only how to draw: redraw the illustration with its line, shapes and finish. Its objects and its colors stay out.`
        : `Attached picture ${i + 2} is a reference for the change: take from it what the change asks for, redrawn in the illustration's own style and colors, and nothing else.`
    ),
  ].join("\n");

/** The prompt for changing a cover that is nearly right. */
export const changePrompt = (
  words: string,
  references: readonly { use: "style" | "subject" }[] = []
): string => {
  const redrawn = references.some(({ use }) => use === "style");
  return [
    references.length > 0 ? changeWords(references) : "",
    `Change this illustration: ${words.trim()}`,
    `Keep everything else as it is: ${
      redrawn
        ? "what it shows, the composition and the colors."
        : "the composition, the colors, the lines and the way it is drawn."
    } ${NEVER}`,
  ]
    .filter(Boolean)
    .join("\n\n");
};
