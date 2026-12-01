import type { FilterDef } from "./filterModel";
import { color, range, select } from "./filterParts";

/**
 * Still more filters: glitches, lenses, distortions and color (the first
 * part, prints, paint and screens, is in filtersMore.ts). Each is a stack of the shader
 * library's own effects, top first (the last is applied first).
 */

const G = "Glitch";
const L = "Lens";
const D = "Distort";
const C = "Color";

const def = (
  id: string,
  name: string,
  category: string,
  blurb: string,
  effects: FilterDef["effects"],
  controls: FilterDef["controls"]
): FilterDef => ({ blurb, category, controls, effects, id, name });

export const MORE_FILTERS_2: FilterDef[] = [
  // ---- Glitch ----------------------------------------------------------------
  def(
    "glitch-lab",
    "Glitch Lab",
    G,
    "Torn blocks, shifted color and broken compression",
    [
      { name: "Glitch" },
      { name: "CompressionArtifacts" },
      { name: "DataMosh", props: { blend: 0.4, intensity: 0.4 } },
    ],
    [
      range("glitch", "Glitch", "Distortion", [[0, "intensity"]], 0, 1, 0.6),
      range("quality", "Quality", "Texture", [[1, "quality"]], 1, 100, 10, 1),
      range("mosh", "Mosh", "Distortion", [[2, "intensity"]], 0, 1, 0.4),
    ]
  ),
  def(
    "compression",
    "Compression",
    G,
    "Saved too many times at low quality",
    [{ name: "CompressionArtifacts" }],
    [range("quality", "Quality", "Texture", [[0, "quality"]], 1, 100, 6, 1)]
  ),
  def(
    "bar-shift",
    "Bar Shift",
    G,
    "Bands of the picture pushed sideways",
    [{ name: "BarShift" }],
    [
      range("count", "Bands", "Shape", [[0, "count"]], 1, 30, 10, 1),
      range("amount", "Shift", "Distortion", [[0, "intensity"]], 0, 1, 0.2),
      range("angle", "Angle", "Shape", [[0, "angle"]], -180, 180, 0, 1),
      range("seed", "Variation", "Shape", [[0, "seed"]], 0, 100, 0, 1),
    ]
  ),
  def(
    "data-streak",
    "Data Streak",
    G,
    "Pixels smeared into long streaks",
    [
      { name: "BarShift", props: { count: 18, intensity: 0.1 } },
      { name: "PixelSort", props: { axis: "horizontal" } },
    ],
    [
      range("amount", "Streak", "Distortion", [[1, "strength"]], 0, 1, 0.9),
      range("reach", "Reach", "Distortion", [[1, "radius"]], 0.03, 0.6, 0.5),
      range("shift", "Shift", "Distortion", [[0, "intensity"]], 0, 1, 0.1),
    ]
  ),
  def(
    "corrupt-tiles",
    "Corrupt Tiles",
    G,
    "Tiles out of place and badly decoded",
    [
      { name: "CompressionArtifacts", props: { quality: 8 } },
      { name: "GlassTiles" },
      { name: "DataMosh", props: { blend: 0.5 } },
    ],
    [
      range("tiles", "Tiles", "Shape", [[1, "tileCount"]], 5, 50, 14, 1),
      range("shift", "Shift", "Distortion", [[1, "intensity"]], 0, 10, 1.5),
      range("mosh", "Mosh", "Distortion", [[2, "intensity"]], 0, 1, 0.5),
    ]
  ),
  def(
    "line-dither",
    "Line Error Dither",
    G,
    "An ordered dither with rows knocked loose",
    [
      { name: "BarShift", props: { count: 24 } },
      { name: "Duotone" },
      { name: "Grayscale" },
      { name: "Dither", props: { colorMode: "source", pattern: "bayer8" } },
    ],
    [
      range("shift", "Row error", "Distortion", [[0, "intensity"]], 0, 1, 0.12),
      range("size", "Pixel size", "Shape", [[3, "pixelSize"]], 1, 12, 3, 1),
      color("dark", "Dark", "Color", [[1, "colorA"]], "#101820"),
      color("light", "Light", "Color", [[1, "colorB"]], "#f2aa4c"),
    ]
  ),

  // ---- Lens ------------------------------------------------------------------
  def(
    "bloom",
    "Bloom",
    L,
    "Highlights glowing into the dark",
    [{ name: "Glow" }],
    [
      range("glow", "Glow", "Tone", [[0, "intensity"]], 0, 10, 2),
      range("threshold", "Threshold", "Tone", [[0, "threshold"]], 0, 1, 0.55),
      range("size", "Spread", "Shape", [[0, "size"]], 0, 100, 30, 1),
    ]
  ),
  def(
    "dreamy",
    "Dreamy",
    L,
    "Soft focus, glow and pastel light",
    [
      { name: "Vignette", props: { color: "#ffffff", intensity: 0.4 } },
      { name: "Glow", props: { intensity: 1.5, threshold: 0.4 } },
      { name: "Tint", props: { amount: 0.15, color: "#ffb6d9" } },
      { name: "DiffuseBlur", props: { intensity: 2 } },
    ],
    [
      range("glow", "Glow", "Tone", [[1, "intensity"]], 0, 10, 1.5),
      color("tint", "Tint", "Color", [[2, "color"]], "#ffb6d9"),
      range("soft", "Softness", "Texture", [[3, "intensity"]], 0, 40, 2),
    ]
  ),
  def(
    "tilt-shift",
    "Tilt Shift",
    L,
    "A band of focus, the rest a miniature blur",
    [{ name: "Saturation", props: { intensity: 1.3 } }, { name: "TiltShift" }],
    [
      range("blur", "Blur", "Texture", [[1, "intensity"]], 0, 100, 60, 1),
      range("band", "Focus band", "Shape", [[1, "width"]], 0, 1, 0.25),
      range("angle", "Angle", "Shape", [[1, "angle"]], 0, 360, 0, 1),
    ]
  ),
  def(
    "bokeh",
    "Bokeh",
    L,
    "Out of focus, lights blooming into shapes",
    [{ name: "BokehBlur" }],
    [
      range("radius", "Blur", "Texture", [[0, "radius"]], 0, 100, 10, 1),
      select(
        "shape",
        "Shape",
        "Shape",
        [[0, "bladeShape"]],
        ["blades", "circle", "star", "heart"],
        "blades"
      ),
      range("gain", "Highlights", "Tone", [[0, "highlightGain"]], 0, 10, 4),
    ]
  ),
  def(
    "zoom-burst",
    "Zoom Burst",
    L,
    "Zoomed during the exposure",
    [{ name: "ZoomBlur" }],
    [
      range("amount", "Zoom", "Distortion", [[0, "intensity"]], 0, 100, 35, 1),
      range("spiral", "Spiral", "Distortion", [[0, "spiral"]], -1, 1, 0),
      range("disp", "Color split", "Color", [[0, "dispersion"]], -1, 1, 0.2),
    ]
  ),
  def(
    "spectral-blur",
    "Spectral Blur",
    L,
    "Each color blurred apart",
    [
      { name: "ChromaticAberration", props: { strength: 0.4 } },
      {
        name: "ChannelBlur",
        props: { blueIntensity: 60, greenIntensity: 30, redIntensity: 10 },
      },
    ],
    [
      range("split", "Split", "Color", [[0, "strength"]], 0, 1, 0.4),
      range("red", "Red blur", "Texture", [[1, "redIntensity"]], 0, 100, 10, 1),
      range(
        "blue",
        "Blue blur",
        "Texture",
        [[1, "blueIntensity"]],
        0,
        100,
        60,
        1
      ),
    ]
  ),
  // ---- Distort ---------------------------------------------------------------
  def(
    "fluted-glass",
    "Fluted Glass",
    D,
    "Seen through ribbed glass",
    [{ name: "FlutedGlass" }],
    [
      select(
        "shape",
        "Ribs",
        "Shape",
        [[0, "shape"]],
        ["bars", "rounded", "waves"],
        "rounded"
      ),
      range("count", "Rib count", "Shape", [[0, "frequency"]], 1, 20, 10, 1),
      range("bend", "Refraction", "Distortion", [[0, "refraction"]], 0, 4, 1.5),
      range("angle", "Angle", "Shape", [[0, "angle"]], 0, 360, 0, 1),
    ]
  ),
  def(
    "glass-tiles",
    "Glass Tiles",
    D,
    "Seen through a grid of glass blocks",
    [{ name: "GlassTiles" }],
    [
      range("tiles", "Tiles", "Shape", [[0, "tileCount"]], 5, 50, 16, 1),
      range("bend", "Refraction", "Distortion", [[0, "intensity"]], 0, 10, 2),
      range("round", "Roundness", "Shape", [[0, "roundness"]], 0, 1, 0.2),
    ]
  ),
  def(
    "ripple",
    "Ripple",
    D,
    "Waves running through the picture",
    [{ name: "WaveDistortion", props: { speed: 0 } }],
    [
      range("strength", "Strength", "Distortion", [[0, "strength"]], 0, 1, 0.3),
      range("freq", "Waves", "Shape", [[0, "frequency"]], 0.1, 10, 3),
      range("angle", "Angle", "Shape", [[0, "angle"]], 0, 360, 0, 1),
      select(
        "type",
        "Wave",
        "Shape",
        [[0, "waveType"]],
        ["sine", "triangle", "square", "sawtooth"],
        "sine"
      ),
    ]
  ),
  def(
    "kaleidoscope",
    "Kaleidoscope",
    D,
    "Mirrored round the middle",
    [{ name: "Kaleidoscope" }],
    [
      range("segments", "Segments", "Shape", [[0, "segments"]], 2, 24, 6, 1),
      range("angle", "Angle", "Shape", [[0, "angle"]], 0, 360, 0, 1),
    ]
  ),
  def(
    "mirror",
    "Mirror",
    D,
    "One half reflected onto the other",
    [{ name: "Mirror" }],
    [range("angle", "Angle", "Shape", [[0, "angle"]], 0, 360, 0, 1)]
  ),
  def(
    "twirl",
    "Twirl",
    D,
    "Twisted round the middle",
    [{ name: "Twirl" }],
    [range("amount", "Twist", "Distortion", [[0, "intensity"]], -5, 5, 1.5)]
  ),
  def(
    "spin-rings",
    "Spin Rings",
    D,
    "Rings turned against each other",
    [{ name: "ConcentricSpin", props: { speed: 0 } }],
    [
      range("rings", "Rings", "Shape", [[0, "rings"]], 1, 30, 8, 1),
      range("amount", "Turn", "Distortion", [[0, "intensity"]], 0, 100, 25, 1),
      range("seed", "Variation", "Shape", [[0, "seed"]], 0, 100, 0, 1),
    ]
  ),
  def(
    "fisheye",
    "Fisheye",
    D,
    "Bulged out from the middle",
    [{ name: "Bulge" }],
    [
      range("amount", "Bulge", "Distortion", [[0, "strength"]], -1, 1, 0.6),
      range("radius", "Radius", "Shape", [[0, "radius"]], 0, 5, 1.2),
    ]
  ),
  def(
    "polar",
    "Polar",
    D,
    "Wrapped into a circle",
    [{ name: "PolarCoordinates" }],
    [
      range("amount", "Amount", "Distortion", [[0, "intensity"]], 0, 1, 1),
      range("wrap", "Wrap", "Shape", [[0, "wrap"]], 0, 2, 1),
    ]
  ),
  def(
    "flow",
    "Flow",
    D,
    "Pushed along a flowing current",
    [{ name: "FlowField" }],
    [
      range(
        "strength",
        "Strength",
        "Distortion",
        [[0, "strength"]],
        0,
        0.5,
        0.15
      ),
      range("detail", "Detail", "Shape", [[0, "detail"]], 0.5, 5, 2),
      range("seed", "Variation", "Shape", [[0, "seed"]], 0, 100, 0, 1),
    ]
  ),
  def(
    "repeat-grid",
    "Repeat Grid",
    D,
    "The picture repeated in a grid",
    [{ name: "Repeater", props: { mode: "grid" } }],
    [
      range("cols", "Columns", "Shape", [[0, "columns"]], 1, 12, 3, 1),
      range("rows", "Rows", "Shape", [[0, "rows"]], 1, 12, 3, 1),
      range("gap", "Gap", "Shape", [[0, "gapX"]], 0, 0.5, 0.05),
    ]
  ),

  // ---- Color -----------------------------------------------------------------
  def(
    "colortone",
    "Colortone",
    C,
    "A film stock with a color wash over it",
    [{ name: "Tint" }, { name: "FilmStock" }],
    [
      select(
        "stock",
        "Stock",
        "Color",
        [[1, "stock"]],
        ["vivid100", "chrome64", "pastel400", "warm200", "velvet50"],
        "chrome64"
      ),
      color("wash", "Wash", "Color", [[0, "color"]], "#3aa0ff"),
      range("amount", "Wash strength", "Color", [[0, "amount"]], 0, 1, 0.2),
    ]
  ),
  def(
    "duotone",
    "Duotone",
    C,
    "Two colors, dark to light",
    [{ name: "Duotone", props: { colorSpace: "oklch" } }],
    [
      color("dark", "Dark", "Color", [[0, "colorA"]], "#1b1b4b"),
      color("light", "Light", "Color", [[0, "colorB"]], "#ffb703"),
      range("blend", "Midpoint", "Tone", [[0, "blend"]], 0, 1, 0.5),
    ]
  ),
  def(
    "tritone",
    "Tritone",
    C,
    "Three colors for shadows, mids and highlights",
    [{ name: "Tritone", props: { colorSpace: "oklch" } }],
    [
      color("dark", "Shadows", "Color", [[0, "colorA"]], "#14213d"),
      color("mid", "Mids", "Color", [[0, "colorB"]], "#e63946"),
      color("light", "Highlights", "Color", [[0, "colorC"]], "#f1faee"),
    ]
  ),
  def(
    "solarize",
    "Solarize",
    C,
    "The brightest tones turned negative",
    [{ name: "Solarize" }],
    [
      range("threshold", "Threshold", "Tone", [[0, "threshold"]], 0, 1, 0.3),
      range("amount", "Strength", "Tone", [[0, "strength"]], 0, 1, 1),
    ]
  ),
  def(
    "infrared",
    "Infrared",
    C,
    "Foliage gone pink, skies dark",
    [{ name: "Saturation", props: { intensity: 1.4 } }, { name: "HueShift" }],
    [range("shift", "Hue", "Color", [[1, "shift"]], -180, 180, 160, 1)]
  ),
  // Navy stipple on cream, swept sideways as if by wind (after Nexus's
  // community filter). Every pixel is one ink or the other: tone becomes the
  // density of the dots, so texture survives as stipple. Applied bottom
  // first: the picture is curled a little by the flow, streaked along the
  // wind, toned, made grey, then each pixel thresholded against white noise
  // and printed in the two inks.
  def(
    "wind-grain",
    "Wind Grain",
    "Print",
    "Navy stipple on cream, swept along by the wind",
    [
      { name: "Duotone", props: { blend: 0.5 } },
      {
        name: "Dither",
        props: {
          colorMode: "source",
          pattern: "whiteNoise",
          pixelSize: 1,
          threshold: 0.5,
        },
      },
      { name: "Grayscale" },
      { name: "BrightnessContrast", props: { contrast: 0.25 } },
      {
        name: "LinearBlur",
        props: { angle: 180, intensity: 4, jitter: 0.6 },
      },
      { name: "FlowField", props: { detail: 2, strength: 0.012 } },
    ],
    [
      color("ink", "Ink", "Color", [[0, "colorA"]], "#1f2a6b"),
      color("paper", "Ground", "Color", [[0, "colorB"]], "#e6d9b8"),
      range("density", "Ink density", "Tone", [[1, "threshold"]], 0, 1, 0.5),
      range("contrast", "Contrast", "Tone", [[3, "contrast"]], -1, 1, 0.25),
      range(
        "brightness",
        "Brightness",
        "Tone",
        [[3, "brightness"]],
        -0.5,
        0.5,
        0
      ),
      range("grain", "Grain size", "Texture", [[1, "pixelSize"]], 1, 6, 1, 1),
      select(
        "pattern",
        "Grain",
        "Texture",
        [[1, "pattern"]],
        ["whiteNoise", "blueNoise"],
        "whiteNoise"
      ),
      range(
        "angle",
        "Wind angle",
        "Distortion",
        [[4, "angle"]],
        0,
        360,
        180,
        1
      ),
      range(
        "sweep",
        "Wind sweep",
        "Distortion",
        [[4, "intensity"]],
        0,
        40,
        4,
        1
      ),
      range(
        "curl",
        "Path curl",
        "Distortion",
        [[5, "strength"]],
        0,
        0.1,
        0.012,
        0.001
      ),
      range("gust", "Gustiness", "Distortion", [[5, "detail"]], 0.5, 5, 2),
      range("calm", "Still center", "Distortion", [[4, "focus"]], 0, 1, 0),
    ]
  ),
  def(
    "poster-grain",
    "Poster Grain",
    C,
    "Flat poster tones with film grain",
    [{ name: "FilmGrain" }, { name: "Posterize" }],
    [
      range("tones", "Tones", "Shape", [[1, "intensity"]], 2, 12, 5, 1),
      range("grain", "Grain", "Texture", [[0, "strength"]], 0, 1, 0.5),
    ]
  ),
  def(
    "vignette",
    "Vignette",
    C,
    "Darkened toward the edges",
    [{ name: "FilmGrain", props: { strength: 0.15 } }, { name: "Vignette" }],
    [
      range("amount", "Strength", "Tone", [[1, "intensity"]], 0, 1, 0.7),
      range("radius", "Radius", "Shape", [[1, "radius"]], 0, 1.5, 0.6),
      color("edge", "Edge color", "Color", [[1, "color"]], "#000000"),
    ]
  ),
];
