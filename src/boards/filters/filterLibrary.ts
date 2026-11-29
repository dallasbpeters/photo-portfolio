import type { FilterDef } from "./filterModel";
import { color, ONE_INK, ONE_INK_PAPER, range, select } from "./filterParts";
import { MORE_FILTERS } from "./filtersMore";
import { MORE_FILTERS_2 } from "./filtersMore2";

/**
 * The filters, each a stack of the shader library's own effects (see the
 * `shaders` package registry) with the few controls worth having. The
 * effects are listed top first: the last one in the list is applied to the
 * picture first.
 */

const PAPER = "Texture";

const CORE_FILTERS: FilterDef[] = [
  {
    blurb: "Three soy inks in coarse dots, a little off register, on paper",
    controls: [
      color("inkA", "Blue ink", "Color", [[3, "cyanColor"]], "#0078bf"),
      color("inkB", "Pink ink", "Color", [[3, "magentaColor"]], "#ff48b0"),
      color("inkC", "Yellow ink", "Color", [[3, "yellowColor"]], "#ffe800"),
      color("paper", "Paper", "Color", [[3, "paperColor"]], "#f3efe6"),
      range(
        "dots",
        "Screen pitch",
        "Shape",
        [[3, "frequency"]],
        20,
        200,
        70,
        1
      ),
      range(
        "register",
        "Misregistration",
        "Distortion",
        [[2, "strength"]],
        0,
        1,
        0.1
      ),
      range("paper-grain", "Paper grain", PAPER, [[1, "roughness"]], 0, 1, 0.4),
      range("grain", "Ink grain", PAPER, [[0, "strength"]], 0, 1, 0.25),
    ],
    effects: [
      { name: "FilmGrain" },
      { name: "Paper" },
      { name: "ChromaticAberration", props: { angle: 30 } },
      { name: "Halftone", props: { blackColor: "#1d2a5c", style: "cmyk" } },
    ],
    id: "risoprint",
    name: "RisoPrint",
  },
  {
    blurb: "Four-color process dots, as a magazine page prints",
    controls: [
      color("paper", "Paper", "Color", [[1, "paperColor"]], "#f6f1e6"),
      range(
        "dots",
        "Screen pitch",
        "Shape",
        [[1, "frequency"]],
        20,
        300,
        90,
        1
      ),
      range(
        "misprint",
        "Misregistration",
        "Distortion",
        [[1, "misprint"]],
        0,
        0.01,
        0.002,
        0.0001
      ),
      range("grain", "Paper grain", PAPER, [[0, "roughness"]], 0, 1, 0.3),
    ],
    effects: [
      { name: "Paper" },
      { name: "Halftone", props: { style: "cmyk" } },
    ],
    id: "cmyk-print",
    name: "CMYK Print",
  },
  {
    blurb: "One black ink in dots on newsprint",
    controls: [
      color("ink", "Ink", "Color", [[1, "blackColor"]], "#1b1b1b"),
      color("paper", "Paper", "Color", ONE_INK_PAPER(1), "#efe9dc"),
      range(
        "dots",
        "Screen pitch",
        "Shape",
        [[1, "frequency"]],
        20,
        300,
        80,
        1
      ),
      range(
        "angle",
        "Screen angle",
        "Shape",
        [[1, "blackAngle"]],
        0,
        90,
        45,
        1
      ),
      range("grain", "Paper grain", PAPER, [[0, "roughness"]], 0, 1, 0.45),
    ],
    effects: [
      { name: "Paper" },
      { name: "Halftone", props: ONE_INK },
      { name: "Grayscale" },
    ],
    id: "newsprint",
    name: "Newsprint",
  },
  {
    blurb: "Prussian blue sun print on rag paper",
    controls: [
      color("deep", "Blue", "Color", [[2, "colorA"]], "#0b2a63"),
      color("light", "Paper", "Color", [[2, "colorB"]], "#e9eef4"),
      range("contrast", "Contrast", "Tone", [[3, "contrast"]], -1, 1, 0.2),
      range("grain", "Paper grain", PAPER, [[1, "roughness"]], 0, 1, 0.5),
      range("edge", "Vignette", PAPER, [[0, "intensity"]], 0, 1, 0.35),
    ],
    effects: [
      { name: "Vignette", props: { color: "#0b2a63", radius: 0.75 } },
      { name: "Paper" },
      { name: "Duotone" },
      { name: "BrightnessContrast" },
      { name: "Grayscale" },
    ],
    id: "cyanotype",
    name: "Cyanotype",
  },
  {
    blurb: "Cut into a few flat tones, as a spray stencil",
    controls: [
      color("ink", "Ink", "Color", [[0, "colorA"]], "#141414"),
      color("paper", "Ground", "Color", [[0, "colorB"]], "#f1ede4"),
      range("levels", "Tones", "Shape", [[1, "intensity"]], 2, 6, 3, 1),
      range("contrast", "Contrast", "Tone", [[2, "contrast"]], -1, 1, 0.4),
    ],
    effects: [
      { name: "Duotone" },
      { name: "Posterize" },
      { name: "BrightnessContrast" },
      { name: "Grayscale" },
    ],
    id: "stencil",
    name: "Stencil",
  },
  {
    blurb: "Lines cut into a plate, as a banknote portrait",
    controls: [
      select(
        "style",
        "Cut",
        "Shape",
        [[0, "style"]],
        ["line", "crosshatch", "spiral"],
        "crosshatch"
      ),
      range(
        "lines",
        "Line density",
        "Shape",
        [[0, "frequency"]],
        20,
        300,
        90,
        1
      ),
      range("angle", "Angle", "Shape", [[0, "angle"]], 0, 180, 8, 1),
      color("ink", "Ink", "Color", [[0, "inkColor"]], "#1a1410"),
      color("paper", "Paper", "Color", [[0, "paperColor"]], "#f4eee2"),
    ],
    effects: [{ name: "Engraving" }],
    id: "engraving",
    name: "Engraving",
  },
  {
    blurb: "Tone built from scattered dots of one ink",
    controls: [
      select(
        "pattern",
        "Pattern",
        "Shape",
        [[2, "pattern"]],
        ["blueNoise", "floydSteinberg", "whiteNoise", "clusteredDot"],
        "blueNoise"
      ),
      range("size", "Dot size", "Shape", [[2, "pixelSize"]], 1, 12, 2, 1),
      range("threshold", "Threshold", "Tone", [[2, "threshold"]], 0, 1, 0.5),
      color("ink", "Ink", "Color", [[0, "colorA"]], "#111111"),
      color("paper", "Paper", "Color", [[0, "colorB"]], "#f5f1e8"),
    ],
    // Dithered in the picture's own colors, then grey, then into the two
    // colors: Dither's own two-color mode painted the whole picture one color.
    effects: [
      { name: "Duotone" },
      { name: "Grayscale" },
      { name: "Dither", props: { colorMode: "source" } },
    ],
    id: "stipple",
    name: "Stipple",
  },
  {
    blurb: "Ordered dots of two colors, as an old screen",
    controls: [
      select(
        "pattern",
        "Pattern",
        "Shape",
        [[2, "pattern"]],
        ["bayer2", "bayer4", "bayer8"],
        "bayer4"
      ),
      range("size", "Pixel size", "Shape", [[2, "pixelSize"]], 1, 20, 4, 1),
      color("dark", "Dark", "Color", [[0, "colorA"]], "#0f380f"),
      color("light", "Light", "Color", [[0, "colorB"]], "#9bbc0f"),
    ],
    effects: [
      { name: "Duotone" },
      { name: "Grayscale" },
      { name: "Dither", props: { colorMode: "source" } },
    ],
    id: "bit-dither",
    name: "1-bit Dither",
  },
  {
    blurb: "The picture typed out in characters",
    controls: [
      range("cell", "Cell size", "Shape", [[0, "cellSize"]], 8, 60, 12, 1),
      select(
        "font",
        "Typeface",
        "Shape",
        [[0, "fontFamily"]],
        [
          "JetBrains Mono",
          "IBM Plex Mono",
          "Space Mono",
          "VT323",
          "Press Start 2P",
          "Courier Prime",
        ],
        "JetBrains Mono"
      ),
      range("gamma", "Gamma", "Tone", [[0, "gamma"]], 0.25, 3, 1),
    ],
    effects: [{ name: "Ascii" }],
    id: "ascii",
    name: "ASCII",
  },
  {
    blurb: "A worn tape: wobble, noise and smeared color",
    controls: [
      range("wobble", "Wobble", "Distortion", [[0, "wobble"]], 0, 5, 1),
      range(
        "noise",
        "Tracking noise",
        "Texture",
        [[0, "scanlineNoise"]],
        0,
        1,
        0.6
      ),
      range("smear", "Smear", "Distortion", [[0, "smear"]], -2, 2, 0.2),
      range("bleed", "Color bleed", "Color", [[1, "strength"]], 0, 1, 0.3),
    ],
    effects: [{ name: "VHS" }, { name: "ChromaticAberration" }],
    id: "vhs",
    name: "VHS",
  },
  {
    blurb: "A tube screen: pixels, scanlines, a dark edge",
    controls: [
      range("pixels", "Pixel size", "Shape", [[0, "pixelSize"]], 8, 128, 96, 1),
      range(
        "scan",
        "Scanlines",
        "Texture",
        [[0, "scanlineIntensity"]],
        0,
        1,
        0.4
      ),
      range("shift", "Color shift", "Color", [[0, "colorShift"]], 0, 10, 1.5),
      range("edge", "Vignette", "Tone", [[0, "vignetteIntensity"]], 0, 1, 0.8),
    ],
    effects: [{ name: "CRTScreen" }],
    id: "crt",
    name: "CRT",
  },
  {
    blurb: "Broken signal: shifted color, torn blocks",
    controls: [
      range("amount", "Intensity", "Distortion", [[0, "intensity"]], 0, 1, 0.5),
      range("shift", "Color shift", "Color", [[0, "rgbShift"]], 0, 20, 5),
      range("blocks", "Blocks", "Shape", [[0, "blockDensity"]], 2, 50, 10, 1),
    ],
    effects: [{ name: "Glitch" }],
    id: "glitch",
    name: "Glitch",
  },
  {
    blurb: "Compression gone wrong: blocks dragged across the frame",
    controls: [
      range("amount", "Intensity", "Distortion", [[0, "intensity"]], 0, 1, 0.6),
      range("mix", "Blend", "Tone", [[0, "blend"]], 0, 1, 0.5),
      range("block", "Block size", "Shape", [[0, "blockSize"]], 30, 150, 48, 1),
      range("drift", "Drift", "Distortion", [[0, "drift"]], 0, 1, 0.35),
      range("seed", "Variation", "Shape", [[0, "seed"]], 0, 100, 0, 1),
    ],
    effects: [{ name: "DataMosh" }],
    id: "datamosh",
    name: "Datamosh",
  },
  {
    blurb: "Rows of pixels sorted by brightness",
    controls: [
      range("amount", "Strength", "Distortion", [[0, "strength"]], 0, 1, 0.8),
      range("reach", "Reach", "Distortion", [[0, "radius"]], 0.03, 0.6, 0.4),
      select(
        "axis",
        "Direction",
        "Shape",
        [[0, "axis"]],
        ["vertical", "horizontal"],
        "vertical"
      ),
      select(
        "order",
        "Order",
        "Shape",
        [[0, "direction"]],
        ["descending", "ascending"],
        "descending"
      ),
    ],
    effects: [{ name: "PixelSort" }],
    id: "pixel-sort",
    name: "Pixel Sort",
  },
  {
    blurb: "Soft washes that bleed into textured paper",
    controls: [
      range("brush", "Brush", "Shape", [[0, "radius"]], 1, 8, 3, 1),
      range("bleed", "Bleed", "Distortion", [[0, "bleed"]], 0, 3, 1),
      range("paper", "Paper", PAPER, [[0, "paper"]], 0, 1, 0.35),
      color("ground", "Paper color", "Color", [[0, "paperColor"]], "#fbf7ec"),
    ],
    effects: [{ name: "Watercolor" }],
    id: "watercolor",
    name: "Watercolor",
  },
  {
    blurb: "Drawn in chalk on a board",
    controls: [
      color("board", "Board", "Color", [[0, "boardColor"]], "#1d2a24"),
      color("chalk", "Chalk", "Color", [[0, "chalkColor"]], "#eceadb"),
      range("edges", "Edges", "Shape", [[0, "edgeSensitivity"]], 0, 1, 0.5),
      range("grain", "Grain", PAPER, [[0, "grain"]], 0, 1, 0.45),
    ],
    effects: [{ name: "Chalkboard" }],
    id: "chalkboard",
    name: "Chalkboard",
  },
  {
    blurb: "A film stock, its glow and its grain",
    controls: [
      select(
        "stock",
        "Stock",
        "Color",
        [[1, "stock"]],
        [
          "portrait400",
          "vivid100",
          "chrome64",
          "slide100",
          "velvet50",
          "everyday400",
          "pastel400",
          "warm200",
          "instant",
        ],
        "portrait400"
      ),
      range("halation", "Halation", "Tone", [[1, "halation"]], 0, 1, 0.4),
      range("grain", "Grain", "Texture", [[0, "strength"]], 0, 1, 0.35),
    ],
    effects: [{ name: "FilmGrain" }, { name: "FilmStock" }],
    id: "film",
    name: "Film",
  },
  {
    blurb: "Black and white film, grain and a dark edge",
    controls: [
      range("grain", "Grain", "Texture", [[0, "strength"]], 0, 1, 0.45),
      range("edge", "Vignette", "Tone", [[1, "intensity"]], 0, 1, 0.5),
      range("halation", "Glow", "Tone", [[2, "halation"]], 0, 1, 0.2),
    ],
    effects: [
      { name: "FilmGrain" },
      { name: "Vignette" },
      { name: "FilmStock", props: { stock: "mono400" } },
    ],
    id: "mono-film",
    name: "Mono Film",
  },
  {
    blurb: "Lines at even steps of brightness, as a survey map",
    controls: [
      range("levels", "Lines", "Shape", [[0, "levels"]], 2, 30, 10, 1),
      range("width", "Line width", "Shape", [[0, "lineWidth"]], 0.5, 5, 1.5),
      color("line", "Line", "Color", [[0, "lineColor"]], "#2b2118"),
      color("ground", "Ground", "Color", [[0, "backgroundColor"]], "#efe6d2"),
    ],
    effects: [
      { name: "ContourLines", props: { colorMode: "custom" } },
      { name: "Grayscale" },
    ],
    id: "topo",
    name: "Topo Survey",
  },
  {
    blurb: "Brightness as heat, cold to hot",
    controls: [
      color("low", "Cold", "Color", [[0, "colorLow"]], "#1a0b2e"),
      color("mid", "Warm", "Color", [[0, "colorMid"]], "#e94560"),
      color("high", "Hot", "Color", [[0, "colorHigh"]], "#f9ed69"),
      range("contrast", "Contrast", "Tone", [[0, "contrast"]], 0, 3, 1),
    ],
    effects: [{ name: "GradientMap", props: { palette: "custom", speed: 0 } }],
    id: "thermal",
    name: "Thermal",
  },
  {
    blurb: "Big square tiles, with gaps if you like",
    controls: [
      range("tiles", "Tile count", "Shape", [[0, "scale"]], 5, 200, 40, 1),
      range("gap", "Gap", "Shape", [[0, "gap"]], 0, 0.9, 0),
      range("round", "Roundness", "Shape", [[0, "roundness"]], 0, 1, 0),
    ],
    effects: [{ name: "Pixelate" }],
    id: "mosaic",
    name: "Mosaic",
  },
];

/** Where each of the filters above sits in the panel. */
const CORE_CATEGORY: Record<string, string> = {
  ascii: "Screen",
  "bit-dither": "Screen",
  chalkboard: "Paint",
  "cmyk-print": "Print",
  crt: "Screen",
  cyanotype: "Print",
  datamosh: "Glitch",
  engraving: "Print",
  film: "Color",
  glitch: "Glitch",
  "mono-film": "Color",
  mosaic: "Distort",
  newsprint: "Print",
  "pixel-sort": "Glitch",
  risoprint: "Print",
  stencil: "Print",
  stipple: "Print",
  thermal: "Color",
  topo: "Paint",
  vhs: "Screen",
  watercolor: "Paint",
};

export const FILTERS: FilterDef[] = [
  ...CORE_FILTERS.map((filter) => ({
    ...filter,
    category: CORE_CATEGORY[filter.id] ?? "More",
  })),
  ...MORE_FILTERS,
  ...MORE_FILTERS_2,
];

/** The panel's sections, in order. */
export const CATEGORIES = [
  "Print",
  "Paint",
  "Screen",
  "Glitch",
  "Lens",
  "Distort",
  "Color",
];

export const filterById = (id: string): FilterDef | undefined =>
  FILTERS.find((filter) => filter.id === id);

/** The definition a picture's filter uses: its own saved one, or the library's. */
export const defOf = (filter: { custom?: FilterDef; id: string }) =>
  filter.custom ?? filterById(filter.id) ?? null;
