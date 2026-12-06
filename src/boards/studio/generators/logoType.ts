import type { Font } from "opentype.js";
import { buildReveal } from "../../../../scripts/viaskai-logo/reveal.mjs";
import type {
  ImageTool,
  RenderContext,
  StudioParam,
  StudioValues,
} from "../types";
import { LOGO_SHAPE_PARAMS, type PlacedShape, placeShape } from "./logoShape";
import { outlineFontFor, textWidth } from "./vectorType";

/**
 * A wordmark set in real type: a word held in square brackets, then the
 * rest of the name ("[via]skai"), each part in its own typeface and weight.
 * Every letter goes in as an outline, so the logo is one SVG that draws the
 * same anywhere. Try the name in a new typeface, then save it to the kit as
 * one of its logos (KitLogoButton.tsx).
 */

const EM = 100;
const DEFAULT_FACE = "DM Sans";

const WEIGHTS = [
  { label: "Regular", value: "400" },
  { label: "Medium", value: "500" },
  { label: "Semibold", value: "600" },
  { label: "Bold", value: "700" },
  { label: "Black", value: "900" },
];

const PARAMS: StudioParam[] = [
  {
    default: "",
    key: "before",
    label: "Before the brackets",
    type: "text",
  },
  {
    default: "",
    key: "before2",
    label: "Then, joined to it",
    type: "text",
  },
  { default: "via", key: "lead", label: "In the brackets", type: "text" },
  {
    default: true,
    key: "dotlessI",
    label: "No dot on the bracketed i",
    type: "checkbox",
  },
  { default: "skai", key: "rest", label: "After them", type: "text" },
  {
    default: 100,
    key: "leadSize",
    label: "Bracketed word size (%)",
    max: 160,
    min: 25,
    type: "range",
  },
  {
    default: 0,
    key: "leadRaise",
    label: "Bracketed word up / down",
    max: 80,
    min: -80,
    type: "range",
  },
  {
    brandRole: "head",
    default: "",
    key: "leadFont",
    label: "Bracketed word typeface",
    type: "font",
  },
  {
    default: "600",
    key: "leadWeight",
    label: "Bracketed word weight",
    options: WEIGHTS,
    type: "select",
  },
  {
    brandRole: "head",
    default: "",
    key: "restFont",
    label: "Second word typeface",
    type: "font",
  },
  {
    default: "400",
    key: "restWeight",
    label: "Second word weight",
    options: WEIGHTS,
    type: "select",
  },
  {
    default: "",
    key: "beforeFont",
    label: "Typeface before the brackets",
    type: "font",
    when: (v) => String(v.before ?? "").trim() !== "",
  },
  {
    default: "",
    key: "beforeWeight",
    label: "Weight before the brackets",
    options: [{ label: "As the second word", value: "" }, ...WEIGHTS],
    type: "select",
    when: (v) => String(v.before ?? "").trim() !== "",
  },
  {
    default: "",
    key: "before2Font",
    label: "Typeface of the joined part",
    type: "font",
    when: (v) => String(v.before2 ?? "").trim() !== "",
  },
  {
    default: "",
    key: "before2Weight",
    label: "Weight of the joined part",
    options: [{ label: "As the second word", value: "" }, ...WEIGHTS],
    type: "select",
    when: (v) => String(v.before2 ?? "").trim() !== "",
  },
  { default: true, key: "brackets", label: "Brackets", type: "checkbox" },
  {
    default: 9,
    key: "bracketWeight",
    label: "Bracket thickness",
    max: 20,
    min: 2,
    type: "range",
    when: (v) => v.brackets !== false,
  },
  {
    default: 20,
    key: "bracketReach",
    label: "Bracket height (past the letters)",
    max: 60,
    min: 0,
    type: "range",
    when: (v) => v.brackets !== false,
  },
  {
    default: 0,
    key: "bracketShift",
    label: "Bracket up / down",
    max: 30,
    min: -30,
    type: "range",
    when: (v) => v.brackets !== false,
  },
  {
    default: 6,
    key: "bracketSpace",
    label: "Space inside the brackets",
    max: 40,
    min: -10,
    type: "range",
    when: (v) => v.brackets !== false,
  },
  {
    default: 6,
    key: "gap",
    label: "Space before the second word",
    max: 60,
    min: -10,
    type: "range",
  },
  {
    default: 0,
    key: "restSlant",
    label: "Slant of the second word (°)",
    max: 15,
    min: -15,
    step: 0.5,
    type: "range",
  },
  {
    default: 2,
    key: "space",
    label: "Space around the logo",
    max: 40,
    min: 0,
    type: "range",
  },
  {
    auto: (_v, palette, brand) => brand?.accent ?? palette[0] ?? "#00ab8c",
    default: "",
    key: "bracketColor",
    label: "Bracket color",
    type: "color",
    when: (v) => v.brackets !== false,
  },
  {
    auto: (_v, palette, brand) => brand?.ink ?? palette.at(-2) ?? "#020402",
    default: "",
    key: "ink",
    label: "Word color",
    type: "color",
  },
  {
    auto: (_v, palette, brand) => brand?.ink ?? palette.at(-2) ?? "#020402",
    default: "",
    key: "restInk",
    label: "Second word color",
    type: "color",
    when: (v) => v.clouds !== true,
  },
  {
    auto: (_v, palette, brand) => brand?.ink ?? palette.at(-2) ?? "#020402",
    default: "",
    key: "beforeInk",
    label: "Color before the brackets",
    type: "color",
    when: (v) => String(v.before ?? "").trim() !== "",
  },
  {
    auto: (_v, palette, brand) => brand?.accent ?? palette[0] ?? "#00ab8c",
    default: "",
    key: "before2Ink",
    label: "Color of the joined part",
    type: "color",
    when: (v) => String(v.before2 ?? "").trim() !== "",
  },
  {
    default: false,
    key: "clouds",
    label: "Clouds (the animated logo)",
    type: "checkbox",
  },
  {
    default: false,
    key: "ground",
    label: "Background",
    type: "checkbox",
    when: (v) => v.clouds !== true,
  },
  {
    default: "#ffffff",
    key: "groundColor",
    label: "Background color",
    type: "color",
    when: (v) => v.ground === true && v.clouds !== true,
  },
  {
    default: 25,
    key: "groundPad",
    label: "Background margin",
    max: 100,
    min: 0,
    type: "range",
    when: (v) => v.ground === true && v.clouds !== true,
  },
  ...LOGO_SHAPE_PARAMS,
];

const num = (value: unknown, or: number) =>
  Number.isFinite(Number(value)) ? Number(value) : or;

const color = (value: unknown, or: string) =>
  typeof value === "string" && value ? value : or;

/** A face for a part: its own pick, else the brand's headline face. */
const faceOf = (
  pick: unknown,
  brandFace: string | null | undefined,
  weight: unknown
): Font | null =>
  outlineFontFor(String(pick || brandFace || DEFAULT_FACE), num(weight, 400));

/** One square bracket as a filled outline, opening right or left. */
const bracket = (
  x: number,
  top: number,
  bottom: number,
  t: number,
  opens: "left" | "right"
) => {
  const arm = t * 2.4;
  const bar = opens === "right" ? x : x + arm - t;
  return [
    `M${bar},${top}h${t}v${bottom - top}h${-t}z`,
    `M${x},${top}h${arm}v${t}h${-arm}z`,
    `M${x},${bottom - t}h${arm}v${t}h${-arm}z`,
  ].join("");
};

const DOTLESS_I = "\u0131";

/**
 * The bracketed word with its i drawn without a dot, as the viaskai logo
 * has it: the face's own dotless i (ı), where the face has one.
 */
const dotless = (text: string, font: Font, on: boolean): string =>
  on && font.charToGlyphIndex(DOTLESS_I) > 0
    ? text.replaceAll("i", DOTLESS_I)
    : text;

interface Set {
  /** Each letter its own shape, as the cloud animation needs. */
  glyphs: string[];
  width: number;
  /** Its ink's left and right edges, from the letters themselves. */
  x1: number;
  x2: number;
  /** Its ink's top and bottom, from the letters themselves. */
  y1: number;
  y2: number;
}

type Path = ReturnType<Font["getPath"]>;

/**
 * The letters leaned about their baseline: a positive angle tips their tops
 * to the right, as an italic does. Done to the outlines themselves, so the
 * logo stays one plain shape per letter, as the cloud animation needs.
 */
const lean = (path: Path, degrees: number): Path => {
  if (!degrees) {
    return path;
  }
  // y grows downward here, so a letter's top (y < 0) moves right.
  const k = -Math.tan((degrees * Math.PI) / 180);
  for (const c of path.commands as Record<string, number | string>[]) {
    for (const [x, y] of [
      ["x", "y"],
      ["x1", "y1"],
      ["x2", "y2"],
    ] as const) {
      if (typeof c[x] === "number" && typeof c[y] === "number") {
        c[x] = (c[x] as number) + k * (c[y] as number);
      }
    }
  }
  return path;
};

const setIn = (
  font: Font,
  text: string,
  x: number,
  slant = 0,
  /** Its type size, and its baseline (up is negative). */
  size = EM,
  y = 0
): Set => {
  const box = lean(font.getPath(text, x, y, size), slant).getBoundingBox();
  return {
    glyphs: font
      .getPaths(text, x, y, size)
      .map((path) => lean(path, slant).toPathData(2))
      .filter((d) => d !== ""),
    width: textWidth(font, text, size),
    x1: box.x1,
    x2: box.x2,
    y1: box.y1,
    y2: box.y2,
  };
};

/**
 * The words before the brackets, in two parts that read as one word ("pre"
 * "tex"), each in its own face (the second word's until given one): the
 * second starts where the first's letters end, by their spacing. `start` is
 * where the rest of the mark begins: after their ink and the gap. Null while
 * a face loads.
 */
const beforeWords = (
  v: StudioValues,
  headFont: string | null | undefined,
  slant: number,
  gap: number
) => {
  const first = faceOf(
    v.beforeFont || v.restFont,
    headFont,
    v.beforeWeight || v.restWeight
  );
  const second = faceOf(
    v.before2Font || v.restFont,
    headFont,
    v.before2Weight || v.restWeight
  );
  if (!(first && second)) {
    return null;
  }
  const before = String(v.before ?? "");
  const before2 = String(v.before2 ?? "");
  const one = setIn(first, before, 0, slant);
  const two = setIn(second, before2, one.width, slant);
  const shown = [
    ...(before.trim() === "" ? [] : [one]),
    ...(before2.trim() === "" ? [] : [two]),
  ];
  const last = shown.at(-1);
  return { one, shown, start: last ? last.x2 + gap : 0, two };
};

/** The wordmark's shapes and its bounds, at EM. Null while a face loads. */
const wordmark = (v: StudioValues, headFont?: string | null) => {
  const leadFace = faceOf(v.leadFont, headFont, v.leadWeight);
  const restFace = faceOf(v.restFont, headFont, v.restWeight);
  const slant = num(v.restSlant, 0);
  const gap = (num(v.gap, 6) / 100) * EM;
  const front = beforeWords(v, headFont, slant, gap);
  if (!(leadFace && restFace && front)) {
    return null;
  }
  const lead = dotless(String(v.lead ?? ""), leadFace, v.dotlessI !== false);
  const rest = String(v.rest ?? "");
  const { start } = front;
  const leadSize = (num(v.leadSize, 100) / 100) * EM;
  const raise = -(num(v.leadRaise, 0) / 100) * EM;
  const withBrackets = v.brackets !== false && lead !== "";
  const t = (num(v.bracketWeight, 9) / 100) * EM;
  // The room between each bracket and the bracketed word.
  const pad = (num(v.bracketSpace, 6) / 100) * EM;
  const bracketW = withBrackets ? t * 2.4 : 0;
  // Placed by the letters' ink, not their advance: a face's side bearings
  // would otherwise open a gap inside the brackets that no setting closes.
  const ink = setIn(leadFace, lead, 0, 0, leadSize, raise);
  const inkW = lead === "" ? 0 : ink.x2 - ink.x1;
  const leadX = start + (withBrackets ? bracketW + pad - ink.x1 : 0);
  const leadSet = setIn(leadFace, lead, leadX, 0, leadSize, raise);
  const leadEnd =
    start +
    (withBrackets ? bracketW + pad + inkW + pad + bracketW : leadSet.width);
  const restSet = setIn(restFace, rest, leadEnd + gap, slant);
  // The brackets reach past the bracketed letters' ink, as far above as
  // below, then move up or down as set.
  const reach = (num(v.bracketReach, 20) / 100) * leadSize;
  const shift = (num(v.bracketShift, 0) / 100) * EM;
  const top = leadSet.y1 - reach - shift;
  const bottom = leadSet.y2 + reach - shift;
  // The frame meets the ink: the brackets' outer edges, or else the letters'
  // own, never their advance widths or the brackets' reach when there are none.
  const parts = [
    ...front.shown,
    ...(withBrackets ? [{ x1: start, x2: leadEnd, y1: top, y2: bottom }] : []),
    ...(lead === "" || withBrackets ? [] : [leadSet]),
    ...(rest.trim() === "" ? [] : [restSet]),
  ];
  const edge = (
    pick: (p: (typeof parts)[number]) => number,
    most: typeof Math.max
  ) => (parts.length ? most(...parts.map(pick)) : 0);
  return {
    before: front.one.glyphs,
    before2: front.two.glyphs,
    bottom: edge((p) => p.y2, Math.max),
    brackets: withBrackets
      ? [
          bracket(start, top, bottom, t, "right"),
          bracket(leadEnd - bracketW, top, bottom, t, "left"),
        ]
      : [],
    lead: leadSet.glyphs,
    left: edge((p) => p.x1, Math.min),
    rest: restSet.glyphs,
    right: edge((p) => p.x2, Math.max),
    top: edge((p) => p.y1, Math.min),
  };
};

type Mark = NonNullable<ReturnType<typeof wordmark>>;

/** The still logo: one shape per bracket and per letter. */
const stillSvg = (
  words: Mark,
  v: StudioValues,
  palette: string[],
  size: { height: number | string; width: number | string },
  /** A shape from another tool, placed beside or behind the words. */
  placed: PlacedShape | null = null
) => {
  // The frame holds the words and the shape together.
  const mark = placed
    ? {
        ...words,
        bottom: Math.max(words.bottom, placed.box.bottom),
        left: Math.min(words.left, placed.box.left),
        right: Math.max(words.right, placed.box.right),
        top: Math.min(words.top, placed.box.top),
      }
    : words;
  // Cropped to the ink, with as much room around it as is set.
  // A background keeps its own margin round the logo, as a card does; with
  // none, the frame meets the ink.
  const grounded = v.ground === true && v.clouds !== true;
  const margin =
    (Math.max(num(v.space, 2), grounded ? num(v.groundPad, 25) : 0) / 100) * EM;
  const x = mark.left - margin;
  const y = mark.top - margin;
  const w = mark.right - mark.left + margin * 2;
  const h = mark.bottom - mark.top + margin * 2;
  const ink = color(v.ink, palette.at(-2) ?? "#020402");
  // The clouds animation tells letters from brackets by color: one ink.
  const restInk = v.clouds === true ? ink : color(v.restInk, ink);
  const beforeInk = color(v.beforeInk, restInk);
  const mint = color(v.bracketColor, palette[0] ?? "#00ab8c");
  const before2Ink = color(v.before2Ink, mint);
  const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
  const ground = grounded
    ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color(v.groundColor, "#ffffff")}"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" preserveAspectRatio="xMidYMid meet" role="img"><title>${String(v.before ?? "")}${String(v.before2 ?? "")}${String(v.lead ?? "")}${String(v.rest ?? "")}</title>${ground}${placed && !placed.front ? placed.svg : ""}${mark.before.map((d) => shape(d, beforeInk)).join("")}${mark.before2.map((d) => shape(d, before2Ink)).join("")}${mark.brackets.map((d) => shape(d, mint)).join("")}${mark.lead.map((d) => shape(d, ink)).join("")}${mark.rest.map((d) => shape(d, restInk)).join("")}${placed?.front ? placed.svg : ""}</svg>`;
};

/** The cloud pictures, loaded the first time the clouds are asked for. */
let sprites: Record<string, string> | null = null;
let asked = false;
const cloudSprites = () => {
  if (!(sprites || asked)) {
    asked = true;
    void import("../../../../scripts/viaskai-logo/clouds.mjs").then((m) => {
      sprites = m.CLOUD_SPRITES;
      // The preview redraws on this, as when a face arrives.
      document.fonts.dispatchEvent(new Event("loadingdone"));
    });
  }
  return sprites;
};

/**
 * The logo with clouds: the kit's animated logo (the same build as
 * /brand/viaskai-reveal.svg), from these letters. It needs the brackets and
 * seven letters, three in them and four after; anything else stays still.
 */
const withClouds = (still: string): string => {
  const clouds = cloudSprites();
  if (!clouds) {
    return still;
  }
  try {
    return buildReveal(still, clouds);
  } catch {
    return still;
  }
};

export const logoTypeTool: ImageTool = {
  blurb:
    "A wordmark in real type: a word in square brackets, then the rest of the name, each in its own typeface. Clouds plays it as the animated logo, with sky drifting inside the second word. Save it to the brand kit as a logo, or as its main logo, which the animated logo is built from.",
  id: "logo-type",
  kind: "image",
  name: "Logo Type",
  params: PARAMS,
  render: (v, ctx) => {
    const { height, width } = ctx;
    const mark = wordmark(v, ctx.brand?.headFont);
    if (!mark) {
      // A face is still loading; the preview redraws when it arrives.
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"></svg>`;
    }
    const still = stillSvg(
      mark,
      v,
      ctx.palette,
      { height, width },
      placeShape(v, mark, EM, ctx.renderTool)
    );
    return v.clouds === true ? withClouds(still) : still;
  },
  vector: true,
};

/**
 * The still logo, whatever the Clouds setting: what the kit keeps. `main`
 * makes it ready to be the animated logo's source: one ink for the letters.
 */
export const logoTypeStill = (
  v: StudioValues,
  ctx: {
    brand?: { headFont?: string | null } | null;
    palette: string[];
    renderTool?: RenderContext["renderTool"];
  },
  main = false
): string | null => {
  const mark = wordmark(v, ctx.brand?.headFont);
  return mark
    ? stillSvg(
        mark,
        { ...v, clouds: main },
        ctx.palette,
        { height: "100%", width: "100%" },
        placeShape(v, mark, EM, ctx.renderTool)
      )
    : null;
};
