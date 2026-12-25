import { svgDoc } from "../rng";
import type {
  ImageTool,
  RenderContext,
  StudioParam,
  StudioValues,
} from "../types";
import { type BackdropFrame, backdropLimit, paintBackdrop } from "./backdropGl";
import { BACKDROP_COLORS } from "./backdropShader";
import { numberOr, oklabOf, rgbOf } from "./liquidColor";
import { luma } from "./mesh";
import { backdropRandom, MESH_KEY, meshPointsOf } from "./meshPoints";

/**
 * Background Studio: a gradient worked out on the GPU, after Pryzm's studio,
 * with passes laid over it in sections that each switch on: optics,
 * pixelate, dither, halftone, ASCII and grain. The colors are the brand's
 * unless picked.
 *
 * The file carries the picture as WebP inside the SVG, drawn no larger than
 * the GPU allows and stretched past that, as Liquid Gradients does.
 */

const TAU = Math.PI * 2;
const WEBP_PREFIX = "data:image/webp";

const SHAPES = [
  ["linear", "Linear"],
  ["radial", "Radial"],
  ["conic", "Conic"],
  ["mesh", "Mesh"],
  ["field", "Warped field"],
  ["twin", "Twin radial"],
] as const;

const BLENDS = [
  ["add", "Additive"],
  ["overlay", "Overlay"],
  ["soft", "Soft light"],
  ["multiply", "Multiply"],
  ["screen", "Screen"],
  ["difference", "Difference"],
  ["exclusion", "Exclusion"],
] as const;

const DITHERS = [
  ["ordered", "Ordered (Bayer)"],
  ["white", "White noise"],
  ["blue", "Blue noise"],
] as const;

const TONES = [
  ["luma", "Luma drives size"],
  ["uniform", "Uniform grid"],
] as const;

const GROUNDS = [
  ["dark", "Darkest color"],
  ["light", "Lightest color"],
  ["black", "Black"],
  ["white", "White"],
] as const;

const options = (list: readonly (readonly [string, string])[]) =>
  list.map(([value, label]) => ({ label, value }));

const indexOf = (
  list: readonly (readonly [string, string])[],
  value: unknown
): number =>
  Math.max(
    0,
    list.findIndex(([v]) => v === value)
  );

const range = (
  section: string,
  key: string,
  label: string,
  initial: number,
  min: number,
  max: number,
  step = 1
): StudioParam => ({
  default: initial,
  key,
  label,
  max,
  min,
  section,
  step,
  type: "range",
});

const on = (key: string) => (v: StudioValues) => Boolean(v[key]);

const PARAMS: StudioParam[] = [
  {
    count: 5,
    key: "colors",
    label: "Colors",
    max: BACKDROP_COLORS,
    section: "gradient",
    type: "colors",
  },
  {
    default: "linear",
    key: "shape",
    label: "Shape",
    options: options(SHAPES),
    section: "gradient",
    type: "select",
  },
  {
    key: MESH_KEY,
    label: "Mesh points",
    section: "gradient",
    type: "meshPoints",
    when: (v) => (v.shape ?? "linear") === "mesh",
  },
  range("gradient", "angle", "Angle", 140, 0, 360),
  range("gradient", "warp", "Warp", 0.38, 0, 1, 0.01),
  range("gradient", "flow", "Flow", 0.2, 0, 1, 0.01),
  range("gradient", "scale", "Scale", 1.2, 0.2, 4, 0.05),
  range("gradient", "detail", "Detail", 3, 1, 6),
  range("gradient", "contrast", "Contrast", 1.1, 0.2, 3, 0.05),
  range("gradient", "moment", "Moment", 0, 0, 100),
  { key: "seed", label: "Seed", section: "gradient", type: "seed" },
  range("optics", "softness", "Softness", 0, 0, 1, 0.01),
  range("optics", "aberration", "Aberration", 0, 0, 1, 0.01),
  {
    default: false,
    key: "pixelate",
    label: "Enable",
    section: "pixelate",
    type: "checkbox",
  },
  {
    ...range("pixelate", "pixelSize", "Cell size", 24, 4, 120),
    when: on("pixelate"),
  },
  {
    default: false,
    key: "dither",
    label: "Enable",
    section: "dither",
    type: "checkbox",
  },
  {
    default: "ordered",
    key: "ditherMode",
    label: "Pattern",
    options: options(DITHERS),
    section: "dither",
    type: "select",
    when: on("dither"),
  },
  { ...range("dither", "ditherLevels", "Levels", 3, 2, 8), when: on("dither") },
  {
    ...range("dither", "ditherSize", "Pixel size", 3, 1, 20),
    when: on("dither"),
  },
  {
    default: false,
    key: "halftone",
    label: "Enable",
    section: "halftone",
    type: "checkbox",
  },
  {
    default: "luma",
    key: "toneMode",
    label: "Dots",
    options: options(TONES),
    section: "halftone",
    type: "select",
    when: on("halftone"),
  },
  {
    ...range("halftone", "toneSize", "Cell size", 28, 6, 120),
    when: on("halftone"),
  },
  {
    ...range("halftone", "toneAngle", "Angle", 45, 0, 90),
    when: on("halftone"),
  },
  {
    default: "dark",
    key: "toneGround",
    label: "Ground",
    options: options(GROUNDS),
    section: "halftone",
    type: "select",
    when: on("halftone"),
  },
  {
    default: false,
    key: "ascii",
    label: "Enable",
    section: "ascii",
    type: "checkbox",
  },
  {
    ...range("ascii", "asciiSize", "Cell size", 40, 10, 120),
    when: on("ascii"),
  },
  {
    default: "dark",
    key: "asciiGround",
    label: "Ground",
    options: options(GROUNDS),
    section: "ascii",
    type: "select",
    when: on("ascii"),
  },
  {
    default: true,
    key: "grain",
    label: "Enable",
    section: "grain",
    type: "checkbox",
  },
  {
    ...range("grain", "grainAmount", "Amount", 0.12, 0, 1, 0.01),
    when: on("grain"),
  },
  {
    ...range("grain", "grainSize", "Size", 1.5, 1, 6, 0.5),
    when: on("grain"),
  },
  {
    default: "add",
    key: "grainBlend",
    label: "Blend",
    options: options(BLENDS),
    section: "grain",
    type: "select",
    when: on("grain"),
  },
];

/** The settings' defaults, for reading a value that was never set. */
const DEFAULTS: Record<string, unknown> = Object.fromEntries(
  PARAMS.flatMap((p) => ("default" in p ? [[p.key, p.default]] : []))
);
const num = (v: StudioValues, key: string) =>
  numberOr(v[key], Number(DEFAULTS[key]) || 0);
const flag = (v: StudioValues, key: string) => Boolean(v[key] ?? DEFAULTS[key]);
const text = (v: StudioValues, key: string) => String(v[key] ?? DEFAULTS[key]);

/** What halftone dots and ASCII glyphs sit on. */
const groundOf = (choice: string, palette: string[]): string => {
  const byLight = [...palette].sort((a, b) => luma(a) - luma(b));
  const grounds: Record<string, string | undefined> = {
    black: "#000000",
    dark: byLight[0],
    light: byLight.at(-1),
    white: "#ffffff",
  };
  return grounds[choice] ?? "#000000";
};

/** Everything the shader needs for these settings and colors. */
export const backdropFrame = (
  v: StudioValues,
  palette: string[]
): BackdropFrame => {
  const colors = palette.slice(0, BACKDROP_COLORS);
  const random = backdropRandom(v);
  const seed = [random(), random(), random(), random()] as const;
  const mesh = meshPointsOf(v, colors);
  const halftone = flag(v, "halftone");
  const ascii = flag(v, "ascii") && !halftone;
  const ground = groundOf(
    text(v, halftone ? "toneGround" : "asciiGround"),
    palette
  );
  const phase = num(v, "moment") / 100 + numberOr(v.liquidPhase, 0);
  return {
    aberration: num(v, "aberration"),
    angle: (num(v, "angle") / 360) * TAU,
    ascii: { on: ascii, size: num(v, "asciiSize") },
    blur: num(v, "softness"),
    colors: colors.map(oklabOf),
    contrast: num(v, "contrast"),
    detail: num(v, "detail"),
    dither: {
      levels: num(v, "ditherLevels"),
      mode: flag(v, "dither") ? indexOf(DITHERS, text(v, "ditherMode")) + 1 : 0,
      size: num(v, "ditherSize"),
    },
    flow: num(v, "flow"),
    grain: {
      amount: flag(v, "grain") ? num(v, "grainAmount") : 0,
      blend: indexOf(BLENDS, text(v, "grainBlend")),
      size: num(v, "grainSize"),
    },
    ground: rgbOf(ground),
    halftone: {
      angle: (num(v, "toneAngle") / 360) * TAU,
      mode: halftone ? indexOf(TONES, text(v, "toneMode")) + 1 : 0,
      size: num(v, "toneSize"),
    },
    mesh: {
      colors: mesh.map((p) => oklabOf(p.color)),
      points: mesh.map((p) => [p.x, p.y]),
      reach: mesh.map((p) => p.reach),
    },
    phase: ((phase % 1) + 1) % 1,
    pixelate: flag(v, "pixelate") ? num(v, "pixelSize") : 0,
    scale: num(v, "scale"),
    seed: [...seed],
    shape: indexOf(SHAPES, text(v, "shape")),
    warp: num(v, "warp"),
  };
};

/** Without WebGL: the colors as a plain linear gradient. */
const fallback = (g: CanvasRenderingContext2D, palette: string[]) => {
  const { height, width } = g.canvas;
  const fill = g.createLinearGradient(0, 0, width, height);
  const stops = palette.length > 1 ? palette : [...palette, ...palette];
  for (const [i, c] of stops.entries()) {
    fill.addColorStop(i / Math.max(1, stops.length - 1), c);
  }
  g.fillStyle = fill;
  g.fillRect(0, 0, width, height);
};

const rasterSize = ({ height, width }: RenderContext) => {
  const k = Math.min(1, backdropLimit() / Math.max(width, height, 1));
  return {
    h: Math.max(1, Math.round(height * k)),
    w: Math.max(1, Math.round(width * k)),
  };
};

const encoded = (canvas: HTMLCanvasElement) => {
  const webp = canvas.toDataURL("image/webp", 0.92);
  return webp.startsWith(WEBP_PREFIX) ? webp : canvas.toDataURL("image/png");
};

const look = (
  group: string,
  name: string,
  values: StudioValues
): { group: string; name: string; values: StudioValues } => ({
  group,
  name,
  values,
});

export const backdropTool: ImageTool = {
  blurb:
    "Gradients from the GPU in the brand's colors, with optics, pixel looks and grain laid over them.",
  draw: (g, v, ctx) => {
    const { height, width } = g.canvas;
    const picture = paintBackdrop(backdropFrame(v, ctx.palette), width, height);
    if (picture) {
      g.drawImage(picture, 0, 0, width, height);
      return;
    }
    fallback(g, ctx.palette);
  },
  id: "backdrop",
  kind: "image",
  looks: [
    look("Gradients", "Linear", {}),
    look("Gradients", "Orb", {
      contrast: 1.3,
      scale: 1,
      shape: "radial",
      warp: 0.2,
    }),
    look("Gradients", "Sweep", { flow: 0.4, shape: "conic", warp: 0.15 }),
    look("Gradients", "Mesh", { contrast: 0.8, shape: "mesh", warp: 0.3 }),
    look("Gradients", "Silk field", {
      detail: 4,
      flow: 0.5,
      scale: 1.6,
      shape: "field",
      warp: 0.8,
    }),
    look("Gradients", "Twin glow", {
      contrast: 1.6,
      shape: "twin",
      warp: 0.25,
    }),
    look("Gradients", "Prism", {
      aberration: 0.7,
      shape: "field",
      softness: 0.2,
      warp: 0.6,
    }),
    look("Gradients", "Haze", {
      grainAmount: 0.25,
      shape: "mesh",
      softness: 0.8,
      warp: 0.5,
    }),
    look("Pixel looks", "Pixels", {
      pixelate: true,
      pixelSize: 40,
      shape: "field",
      warp: 0.6,
    }),
    look("Pixel looks", "Bayer", {
      dither: true,
      ditherLevels: 2,
      ditherSize: 4,
      shape: "radial",
    }),
    look("Pixel looks", "Noise dither", {
      dither: true,
      ditherLevels: 3,
      ditherMode: "blue",
      ditherSize: 2,
      shape: "mesh",
    }),
    look("Pixel looks", "Halftone", {
      grain: false,
      halftone: true,
      shape: "field",
      toneSize: 24,
      warp: 0.6,
    }),
    look("Pixel looks", "Dot grid", {
      grain: false,
      halftone: true,
      shape: "conic",
      toneAngle: 0,
      toneMode: "uniform",
      toneSize: 34,
    }),
    look("Pixel looks", "Terminal", {
      ascii: true,
      asciiGround: "black",
      asciiSize: 44,
      grain: false,
      shape: "field",
      warp: 0.7,
    }),
    look("Pixel looks", "Film", {
      grainAmount: 0.45,
      grainBlend: "overlay",
      grainSize: 2,
      shape: "radial",
    }),
  ],
  name: "Background Studio",
  params: PARAMS,
  render: (v, ctx) => {
    const { height: h, width: w } = ctx;
    const size = rasterSize(ctx);
    const picture = paintBackdrop(
      backdropFrame(v, ctx.palette),
      size.w,
      size.h
    );
    const body = picture
      ? `<image width="${w}" height="${h}" preserveAspectRatio="none" href="${encoded(picture)}"/>`
      : `<rect width="${w}" height="${h}" fill="${ctx.palette[0] ?? "#000"}"/>`;
    return svgDoc(w, h, body);
  },
  sections: [
    { id: "gradient", open: true, title: "Gradient" },
    {
      blurb: "Softness blurs the color; aberration splits red and blue apart.",
      id: "optics",
      title: "Optics",
    },
    {
      blurb: "Big square cells of one color each.",
      enable: "pixelate",
      id: "pixelate",
      title: "Pixelate",
    },
    {
      blurb:
        "Quantize the color with an ordered, white noise or blue noise pattern.",
      enable: "dither",
      id: "dither",
      title: "Dither",
    },
    {
      blurb:
        "Print-style dot grids. Luma drives dot size, or use Uniform grid for fixed-size colored dots.",
      enable: "halftone",
      id: "halftone",
      title: "Halftone",
    },
    {
      blurb:
        "Turn brightness into glyphs, like a terminal art pass. Halftone wins when both are on.",
      enable: "ascii",
      id: "ascii",
      title: "ASCII",
    },
    { enable: "grain", id: "grain", title: "Grain" },
  ],
};
