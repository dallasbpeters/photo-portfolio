import type { Font } from "opentype.js";
import { buildReveal } from "../../../../scripts/viaskai-logo/reveal.mjs";
import type { ImageTool, RenderContext, StudioValues } from "../types";
import { type PlacedShape, placeShape } from "./logoShape";
import { LOGO_TYPE_PARAMS as PARAMS } from "./logoTypeParams";
import { outlineFontFor, textWidth, trackingOf } from "./vectorType";

/**
 * A wordmark set in real type: a word held in square brackets, then the
 * rest of the name ("[via]skai"), each part in its own typeface and weight.
 * Every letter goes in as an outline, so the logo is one SVG that draws the
 * same anywhere. Try the name in a new typeface, then save it to the kit as
 * one of its logos (KitLogoButton.tsx).
 */

const EM = 100;
const DEFAULT_FACE = "DM Sans";

const num = (value: unknown, or: number) =>
  Number.isFinite(Number(value)) ? Number(value) : or;

const color = (value: unknown, or: string) =>
  typeof value === "string" && value ? value : or;

const hasText = (values: StudioValues, key: string) =>
  String(values[key] ?? "").trim() !== "";

const fontOf = (values: StudioValues, key: string, fallback: string) =>
  String(values[key] || fallback).trim();

const fontsOf = (values: StudioValues, headFont: string) => {
  const fonts = [
    ...(hasText(values, "before")
      ? [fontOf(values, "beforeFont", headFont)]
      : []),
    ...(hasText(values, "before2")
      ? [fontOf(values, "before2Font", headFont)]
      : []),
    fontOf(values, "leadFont", headFont),
    fontOf(values, "restFont", headFont),
  ];
  return [...new Set(fonts.filter(Boolean))];
};

const colorsOf = (values: StudioValues, palette: string[]) => {
  const ink = color(values.ink, palette.at(-2) ?? "#020402");
  const bracket = color(values.bracketColor, palette[0] ?? "#00ab8c");
  const rest = values.clouds === true ? ink : color(values.restInk, ink);
  const colors: string[] = [];
  if (values.brackets !== false) {
    colors.push(bracket);
  }
  colors.push(ink);
  if (values.clouds !== true) {
    colors.push(rest);
  }
  if (hasText(values, "before")) {
    colors.push(color(values.beforeInk, rest));
  }
  if (hasText(values, "before2")) {
    colors.push(color(values.before2Ink, bracket));
  }
  if (values.ground === true && values.clouds !== true) {
    colors.push(color(values.groundColor, "#ffffff"));
  }
  return [...new Set(colors.map((paint) => paint.toUpperCase()))];
};

/** A useful kit label for the typefaces and inks this wordmark actually uses. */
export const logoTypeName = (
  values: StudioValues,
  ctx: {
    brand?: { headFont?: string | null } | null;
    palette: string[];
  }
): string => {
  const headFont = ctx.brand?.headFont || DEFAULT_FACE;
  const fonts = fontsOf(values, headFont);
  const colors = colorsOf(values, ctx.palette);
  return `${fonts.join(" + ")} · ${colors.join(" + ")}`;
};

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
  // Two decimal places, as the letters have: no float dust in the file.
  const n = (value: number) => Number(value.toFixed(2));
  const arm = t * 2.4;
  const bar = opens === "right" ? x : x + arm - t;
  return [
    `M${n(bar)},${n(top)}h${n(t)}v${n(bottom - top)}h${n(-t)}z`,
    `M${n(x)},${n(top)}h${n(arm)}v${n(t)}h${n(-arm)}z`,
    `M${n(x)},${n(bottom - t)}h${n(arm)}v${n(t)}h${n(-arm)}z`,
  ].join("");
};

const XML_UNSAFE = /[&<>"]/g;
const XML_ENTITIES: Record<string, string> = {
  '"': "&quot;",
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};
/** Typed words made safe to write into the SVG: a name may have an & in it. */
const escaped = (text: string): string =>
  text.replace(XML_UNSAFE, (char) => XML_ENTITIES[char] ?? char);

const DOTLESS_I = "\u0131";

const LETTER_I = 105;

/**
 * A word with its i drawn without a dot, as the viaskai logo has it: the
 * face's own dotless i (ı), where the face has one. A face without one keeps
 * its i, and `strip` says to take the dot off the outline (withoutDot).
 */
const dotless = (
  text: string,
  font: Font,
  on: boolean
): { strip: boolean; text: string } => {
  if (!(on && text.includes("i"))) {
    return { strip: false, text };
  }
  return font.charToGlyphIndex(DOTLESS_I) > 0
    ? { strip: false, text: text.replaceAll("i", DOTLESS_I) }
    : { strip: true, text };
};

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

type Command = Record<string, number | string>;

/** The bounds of the letters' ink, all of them together. */
const inkOf = (paths: Path[]) => {
  const boxes = paths
    .filter((path) => path.commands.length > 0)
    .map((path) => path.getBoundingBox());
  const edge = (
    most: typeof Math.max,
    pick: (b: (typeof boxes)[0]) => number
  ) => (boxes.length ? most(...boxes.map(pick)) : 0);
  return {
    x1: edge(Math.min, (b) => b.x1),
    x2: edge(Math.max, (b) => b.x2),
    y1: edge(Math.min, (b) => b.y1),
    y2: edge(Math.max, (b) => b.y2),
  };
};

/** The highest and lowest points of one closed shape of a letter. */
const reachOf = (contour: Command[]) => {
  const ys = contour.flatMap((c) =>
    ["y", "y1", "y2"].flatMap((key) =>
      typeof c[key] === "number" ? [c[key] as number] : []
    )
  );
  return { bottom: Math.max(...ys), top: Math.min(...ys) };
};

/**
 * An i's outline without its dot: every closed shape that sits wholly above
 * the stem is left out. A letter of one shape is returned as it is.
 */
export const withoutDot = (path: Path): Path => {
  const contours: Command[][] = [];
  for (const command of path.commands as Command[]) {
    if (command.type === "M" || contours.length === 0) {
      contours.push([]);
    }
    contours.at(-1)?.push(command);
  }
  if (contours.length < 2) {
    return path;
  }
  const reaches = contours.map(reachOf);
  // Up is negative: the stem is the shape that reaches lowest.
  const stem = reaches.reduce((a, b) => (b.bottom > a.bottom ? b : a));
  path.commands = contours
    .filter((_, i) => reaches[i].bottom > stem.top)
    .flat() as Path["commands"];
  return path;
};

const setIn = (
  font: Font,
  text: string,
  x: number,
  slant = 0,
  /** Its type size, and its baseline (up is negative). */
  size = EM,
  y = 0,
  /** Letter spacing, in em. */
  tracking = 0,
  /** Take the dot off each i's outline: for a face with no dotless i. */
  strip = false
): Set => {
  const spacing = { letterSpacing: tracking };
  const letters = strip ? font.stringToGlyphs(text) : [];
  const paths = font
    .getPaths(text, x, y, size, spacing)
    .map((path, i) =>
      lean(
        letters[i]?.unicodes.includes(LETTER_I) ? withoutDot(path) : path,
        slant
      )
    );
  // With a dot taken off, the ink is what is left of the letters.
  const box = strip
    ? inkOf(paths)
    : lean(font.getPath(text, x, y, size, spacing), slant).getBoundingBox();
  return {
    glyphs: paths.map((path) => path.toPathData(2)).filter((d) => d !== ""),
    width: textWidth(font, text, size, tracking),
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
  const bare = v.dotlessAll === true;
  const { strip, text: before } = dotless(String(v.before ?? ""), first, bare);
  const { strip: strip2, text: before2 } = dotless(
    String(v.before2 ?? ""),
    second,
    bare
  );
  const one = setIn(
    first,
    before,
    0,
    slant,
    (num(v.beforeSize, 100) / 100) * EM,
    0,
    trackingOf(v.beforeTracking),
    strip
  );
  const two = setIn(
    second,
    before2,
    one.width,
    slant,
    (num(v.before2Size, 100) / 100) * EM,
    0,
    trackingOf(v.before2Tracking),
    strip2
  );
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
  const bare = v.dotlessAll === true;
  const { strip: leadStrip, text: lead } = dotless(
    String(v.lead ?? ""),
    leadFace,
    bare || v.dotlessI !== false
  );
  const { strip: restStrip, text: rest } = dotless(
    String(v.rest ?? ""),
    restFace,
    bare
  );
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
  const leadTracking = trackingOf(v.leadTracking);
  const ink = setIn(
    leadFace,
    lead,
    0,
    0,
    leadSize,
    raise,
    leadTracking,
    leadStrip
  );
  const inkW = lead === "" ? 0 : ink.x2 - ink.x1;
  const leadX = start + (withBrackets ? bracketW + pad - ink.x1 : 0);
  const leadSet = setIn(
    leadFace,
    lead,
    leadX,
    0,
    leadSize,
    raise,
    leadTracking,
    leadStrip
  );
  const leadEnd =
    start +
    (withBrackets ? bracketW + pad + inkW + pad + bracketW : leadSet.width);
  const restSet = setIn(
    restFace,
    rest,
    leadEnd + gap,
    slant,
    (num(v.restSize, 100) / 100) * EM,
    0,
    trackingOf(v.restTracking),
    restStrip
  );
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
  // One group for each part of the name, so the file says what each shape
  // is. The fill stays on each path: the animated logo reads it from there
  // (scripts/viaskai-logo/reveal.mjs).
  const part = (id: string, shapes: string[], fill: string) =>
    shapes.length
      ? `<g data-part="${id}">${shapes.map((d) => `<path d="${d}" fill="${fill}"/>`).join("")}</g>`
      : "";
  const ground = grounded
    ? `<rect data-part="ground" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${color(v.groundColor, "#ffffff")}"/>`
    : "";
  // The name as it is typed, for a screen reader: the letters are shapes.
  const name = escaped(
    `${String(v.before ?? "")}${String(v.before2 ?? "")}${String(v.lead ?? "")}${String(v.rest ?? "")}`
  );
  const named = name.trim() === "" ? "" : ` aria-label="${name}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" preserveAspectRatio="xMidYMid meet" role="img"${named}><title>${name}</title>${ground}${placed && !placed.front ? placed.svg : ""}${part("before", mark.before, beforeInk)}${part("before-joined", mark.before2, before2Ink)}${part("brackets", mark.brackets, mint)}${part("bracketed", mark.lead, ink)}${part("after", mark.rest, restInk)}${placed?.front ? placed.svg : ""}</svg>`;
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
