import type { FilterDef } from "./filterModel";
import { color, ONE_INK, ONE_INK_PAPER, range, select } from "./filterParts";

/**
 * More filters, in the panel's sections: prints and papers, paint, screens,
 * glitches, lenses, distortions and color. Each is a stack of the shader
 * library's own effects, top first (the last is applied first).
 */

const P = "Print";
const PAINT = "Paint";
const S = "Screen";

const def = (
  id: string,
  name: string,
  category: string,
  blurb: string,
  effects: FilterDef["effects"],
  controls: FilterDef["controls"]
): FilterDef => ({ blurb, category, controls, effects, id, name });

export const MORE_FILTERS: FilterDef[] = [
  // ---- Print and paper ---------------------------------------------------
  def(
    "print-scan",
    "Print Scan",
    P,
    "A printed page put back through a scanner",
    [
      { name: "FilmGrain" },
      { name: "Paper" },
      { name: "ChromaticAberration", props: { angle: 90 } },
      { name: "Halftone", props: { frequency: 160, style: "cmyk" } },
      { name: "BrightnessContrast" },
    ],
    [
      range(
        "dots",
        "Screen pitch",
        "Shape",
        [[3, "frequency"]],
        60,
        300,
        160,
        1
      ),
      range("shift", "Scan shift", "Distortion", [[2, "strength"]], 0, 1, 0.08),
      range("contrast", "Contrast", "Tone", [[4, "contrast"]], -1, 1, 0.15),
      range("grain", "Scan grain", "Texture", [[0, "strength"]], 0, 1, 0.3),
    ]
  ),
  def(
    "paper-texture",
    "Paper Texture",
    P,
    "The picture printed onto rough, warm paper",
    [{ name: "Paper" }, { name: "Tint", props: { amount: 0.12 } }],
    [
      range("rough", "Roughness", "Texture", [[0, "roughness"]], 0, 1, 0.6),
      range("grain", "Grain size", "Texture", [[0, "grainScale"]], 0.1, 3, 1.2),
      range("lift", "Paper lift", "Texture", [[0, "displacement"]], 0, 1, 0.25),
      color("warm", "Paper tone", "Color", [[1, "color"]], "#c8a46a"),
    ]
  ),
  def(
    "print-cutout",
    "Print Cutout",
    P,
    "Flat cut-paper shapes in a few tones",
    [
      { name: "DropShadow", props: { blur: 3, distance: 0.02 } },
      { name: "Paper" },
      { name: "Posterize" },
      { name: "Saturation" },
    ],
    [
      range("tones", "Tones", "Shape", [[2, "intensity"]], 2, 10, 4, 1),
      range("color", "Saturation", "Color", [[3, "intensity"]], 0, 3, 1.3),
      range("shadow", "Shadow", "Tone", [[0, "intensity"]], 0, 1, 0.15),
    ]
  ),
  def(
    "grunge-print",
    "Grunge Print",
    P,
    "A worn, over-inked one-color print",
    [
      { name: "FilmGrain" },
      { name: "Paper", props: { roughness: 0.8 } },
      { name: "Duotone" },
      { name: "Posterize" },
      { name: "BrightnessContrast", props: { brightness: 0.2 } },
      { name: "Grayscale" },
    ],
    [
      color("ink", "Ink", "Color", [[2, "colorA"]], "#1a1a1a"),
      color("paper", "Paper", "Color", [[2, "colorB"]], "#ece4d4"),
      range("tones", "Tones", "Shape", [[3, "intensity"]], 2, 8, 4, 1),
      range("contrast", "Contrast", "Tone", [[4, "contrast"]], -1, 1, 0.1),
      range("grain", "Grit", "Texture", [[0, "strength"]], 0, 1, 0.4),
    ]
  ),
  def(
    "grime-halftone",
    "Grime Halftone",
    P,
    "Coarse dots, gritty and smudged",
    [
      { name: "FilmGrain" },
      { name: "Paper", props: { roughness: 0.7 } },
      { name: "Halftone", props: ONE_INK },
      { name: "BrightnessContrast", props: { contrast: 0.2 } },
      { name: "Grayscale" },
    ],
    [
      range(
        "dots",
        "Screen pitch",
        "Shape",
        [[2, "frequency"]],
        10,
        120,
        55,
        1
      ),
      range(
        "angle",
        "Screen angle",
        "Shape",
        [[2, "blackAngle"]],
        0,
        90,
        30,
        1
      ),
      color("ink", "Ink", "Color", [[2, "blackColor"]], "#161616"),
      color("paper", "Paper", "Color", ONE_INK_PAPER(2), "#e9e2d2"),
      range("grain", "Grime", "Texture", [[0, "strength"]], 0, 1, 0.4),
    ]
  ),
  def(
    "pop-art",
    "Pop Art",
    P,
    "Big comic dots and loud flat color",
    [
      { name: "Halftone", props: { style: "cmyk" } },
      { name: "Posterize" },
      { name: "Saturation" },
    ],
    [
      range("dots", "Dot size", "Shape", [[0, "frequency"]], 10, 120, 35, 1),
      range("tones", "Tones", "Shape", [[1, "intensity"]], 2, 8, 4, 1),
      range("color", "Saturation", "Color", [[2, "intensity"]], 0, 3, 1.8),
    ]
  ),
  def(
    "ink-press",
    "Ink Press",
    P,
    "Two inks pressed hard into soft paper",
    [
      { name: "Paper", props: { displacement: 0.4 } },
      { name: "Duotone" },
      { name: "Posterize" },
    ],
    [
      color("ink", "Ink", "Color", [[1, "colorA"]], "#2b1d6b"),
      color("paper", "Paper", "Color", [[1, "colorB"]], "#f1d9b5"),
      range("tones", "Tones", "Shape", [[2, "intensity"]], 2, 10, 5, 1),
      range("press", "Press", "Texture", [[0, "displacement"]], 0, 1, 0.4),
    ]
  ),
  def(
    "ink-paper",
    "Ink Over Paper",
    P,
    "Fine pen lines on paper",
    [{ name: "Paper" }, { name: "Engraving", props: { style: "line" } }],
    [
      range(
        "lines",
        "Line density",
        "Shape",
        [[1, "frequency"]],
        20,
        300,
        120,
        1
      ),
      range("angle", "Angle", "Shape", [[1, "angle"]], 0, 180, 45, 1),
      color("ink", "Ink", "Color", [[1, "inkColor"]], "#1b2a4a"),
      color("paper", "Paper", "Color", [[1, "paperColor"]], "#f4efe4"),
    ]
  ),
  def(
    "spiral-engraving",
    "Spiral Engraving",
    P,
    "One line wound round from the middle",
    [{ name: "Engraving", props: { style: "spiral" } }],
    [
      range(
        "lines",
        "Line density",
        "Shape",
        [[0, "frequency"]],
        20,
        300,
        110,
        1
      ),
      range("relief", "Relief", "Shape", [[0, "relief"]], 0, 2, 0.8),
      color("ink", "Ink", "Color", [[0, "inkColor"]], "#111111"),
      color("paper", "Paper", "Color", [[0, "paperColor"]], "#f6f2e8"),
    ]
  ),
  def(
    "threshold",
    "Threshold",
    P,
    "Every tone pushed to one of two colors",
    [
      { name: "Duotone" },
      { name: "Posterize", props: { intensity: 2 } },
      { name: "BrightnessContrast" },
      { name: "Grayscale" },
    ],
    [
      color("dark", "Dark", "Color", [[0, "colorA"]], "#000000"),
      color("light", "Light", "Color", [[0, "colorB"]], "#ffffff"),
      range("level", "Level", "Tone", [[2, "brightness"]], -1, 1, 0.2),
      range("contrast", "Contrast", "Tone", [[2, "contrast"]], -1, 1, 0),
    ]
  ),
  def(
    "blueprint",
    "Blueprint",
    P,
    "White lines on blueprint blue",
    [{ name: "Chalkboard", props: { grain: 0.15, shading: 0 } }],
    [
      color("ground", "Blue", "Color", [[0, "boardColor"]], "#1f4e8c"),
      color("line", "Lines", "Color", [[0, "chalkColor"]], "#e9f1ff"),
      range("edges", "Edges", "Shape", [[0, "edgeSensitivity"]], 0, 1, 0.6),
      range(
        "width",
        "Line width",
        "Shape",
        [[0, "edgeThickness"]],
        0.5,
        4,
        1.2
      ),
    ]
  ),

  // ---- Paint ---------------------------------------------------------------
  def(
    "cel-shading",
    "Cel Shading",
    PAINT,
    "Flat bands of color, sharp-edged, like an animation cel",
    [
      { name: "Sharpness", props: { sharpness: 0.6 } },
      { name: "Saturation" },
      { name: "Posterize" },
    ],
    [
      range("tones", "Tones", "Shape", [[2, "intensity"]], 2, 8, 4, 1),
      range("color", "Saturation", "Color", [[1, "intensity"]], 0, 3, 1.1),
      range("edge", "Edge", "Shape", [[0, "sharpness"]], 0, 5, 0.6),
    ]
  ),
  def(
    "crayons",
    "Crayons",
    PAINT,
    "Waxy color dragged over rough paper",
    [
      { name: "FilmGrain" },
      { name: "Paper", props: { roughness: 0.75 } },
      { name: "Watercolor", props: { bleed: 0.4, radius: 2 } },
      { name: "Saturation" },
    ],
    [
      range("rough", "Paper", "Texture", [[1, "roughness"]], 0, 1, 0.75),
      range("wax", "Wax", "Texture", [[0, "strength"]], 0, 1, 0.5),
      range("color", "Saturation", "Color", [[3, "intensity"]], 0, 3, 1.3),
    ]
  ),
  def(
    "airbrush",
    "Airbrush",
    PAINT,
    "Soft sprayed color, fine speckle",
    [
      { name: "FilmGrain", props: { strength: 0.25 } },
      { name: "DiffuseBlur" },
      { name: "Posterize" },
    ],
    [
      range("spray", "Spray", "Texture", [[1, "intensity"]], 0, 100, 2),
      range("tones", "Tones", "Shape", [[2, "intensity"]], 2, 16, 8, 1),
      range("speckle", "Speckle", "Texture", [[0, "strength"]], 0, 1, 0.25),
    ]
  ),
  def(
    "neon-airbrush",
    "Neon Airbrush",
    PAINT,
    "Sprayed in glowing neon",
    [
      { name: "Glow", props: { intensity: 1, threshold: 0.4 } },
      { name: "DiffuseBlur", props: { intensity: 2 } },
      { name: "Tritone", props: { colorSpace: "oklch" } },
    ],
    [
      color("dark", "Shadows", "Color", [[2, "colorA"]], "#1b0b3a"),
      color("mid", "Mids", "Color", [[2, "colorB"]], "#ff2bd6"),
      color("light", "Highlights", "Color", [[2, "colorC"]], "#2bf3ff"),
      range("glow", "Glow", "Tone", [[0, "intensity"]], 0, 10, 1),
    ]
  ),
  def(
    "spray-paint",
    "Spray Paint",
    PAINT,
    "Stenciled spray with overspray grain",
    [
      { name: "FilmGrain", props: { strength: 0.5 } },
      { name: "DiffuseBlur", props: { intensity: 3 } },
      { name: "Posterize", props: { intensity: 3 } },
      { name: "Saturation" },
    ],
    [
      range("tones", "Tones", "Shape", [[2, "intensity"]], 2, 8, 3, 1),
      range("over", "Overspray", "Texture", [[1, "intensity"]], 0, 60, 3),
      range("color", "Saturation", "Color", [[3, "intensity"]], 0, 3, 1.5),
    ]
  ),
  def(
    "knitwear",
    "Knitwear",
    PAINT,
    "The picture knitted in wool",
    [{ name: "Wool" }],
    [
      range("amount", "Wool", "Texture", [[0, "intensity"]], 0, 1, 1),
      range("stitch", "Stitch size", "Shape", [[0, "scale"]], 0.1, 8, 2),
      range("fuzz", "Fuzz", "Distortion", [[0, "distortion"]], 0, 1, 0.2),
    ]
  ),
  def(
    "stone",
    "Stone Carving",
    PAINT,
    "Cut into stone",
    [{ name: "Stone" }],
    [
      range("amount", "Stone", "Texture", [[0, "intensity"]], 0, 1, 1),
      range("grain", "Grain size", "Shape", [[0, "scale"]], 0.1, 8, 2),
      range("contrast", "Contrast", "Tone", [[0, "contrast"]], -1, 2, 0.5),
    ]
  ),
  def(
    "gold-emboss",
    "Gold Emboss",
    PAINT,
    "Pressed into gold leaf",
    [{ name: "Emboss" }, { name: "Duotone" }, { name: "Grayscale" }],
    [
      color("deep", "Shadow gold", "Color", [[1, "colorA"]], "#5a3c0c"),
      color("light", "Light gold", "Color", [[1, "colorB"]], "#f5d77a"),
      range("depth", "Depth", "Shape", [[0, "depth"]], -1, 1, -0.6),
      range("light", "Light", "Tone", [[0, "lightIntensity"]], 0, 2, 0.8),
    ]
  ),
  // ---- Screen --------------------------------------------------------------
  def(
    "crt-lines",
    "CRT Lines",
    S,
    "Heavy scanlines on a curved tube",
    [{ name: "CRTScreen", props: { scanlineFrequency: 300 } }],
    [
      range(
        "scan",
        "Scanlines",
        "Texture",
        [[0, "scanlineIntensity"]],
        0,
        1,
        0.8
      ),
      range(
        "freq",
        "Line count",
        "Shape",
        [[0, "scanlineFrequency"]],
        100,
        800,
        300,
        1
      ),
      range("bright", "Brightness", "Tone", [[0, "brightness"]], 0.5, 2, 1.2),
    ]
  ),
  def(
    "night-vision",
    "Night Vision",
    S,
    "Green phosphor, grain and scanlines",
    [
      { name: "Vignette", props: { intensity: 0.8 } },
      { name: "FilmGrain", props: { strength: 0.5 } },
      { name: "CRTScreen", props: { colorShift: 0, pixelSize: 128 } },
      { name: "Duotone" },
      { name: "Grayscale" },
    ],
    [
      color("dark", "Dark", "Color", [[3, "colorA"]], "#021a06"),
      color("light", "Glow", "Color", [[3, "colorB"]], "#8dff8a"),
      range("grain", "Grain", "Texture", [[1, "strength"]], 0, 1, 0.5),
    ]
  ),
  def(
    "acid-glyph",
    "Acid Glyph",
    S,
    "Characters in acid colors",
    [
      { name: "GradientMap", props: { palette: "neon", speed: 0 } },
      { name: "Ascii", props: { characters: "01" } },
    ],
    [
      range("cell", "Cell size", "Shape", [[1, "cellSize"]], 6, 40, 12, 1),
      select(
        "palette",
        "Colors",
        "Color",
        [[0, "palette"]],
        ["neon", "fire", "rainbow", "ocean"],
        "neon"
      ),
    ]
  ),
  def(
    "pixel-art",
    "Pixel Art",
    S,
    "Big pixels in a few colors",
    [{ name: "Posterize" }, { name: "Pixelate" }],
    [
      range("pixels", "Pixel count", "Shape", [[1, "scale"]], 8, 200, 64, 1),
      range("tones", "Colors", "Color", [[0, "intensity"]], 2, 12, 5, 1),
    ]
  ),
  def(
    "dot-matrix",
    "Dot Matrix",
    S,
    "Round dots on a grid, like an LED board",
    [{ name: "Pixelate", props: { gap: 0.12, roundness: 1 } }],
    [
      range("dots", "Dot count", "Shape", [[0, "scale"]], 10, 200, 70, 1),
      range("gap", "Gap", "Shape", [[0, "gap"]], 0, 0.9, 0.12),
    ]
  ),
  def(
    "signal-bleed",
    "Signal Bleed",
    S,
    "Colors sliding off each other",
    [{ name: "ChannelBlur" }, { name: "ChromaticAberration" }],
    [
      range("split", "Split", "Color", [[1, "strength"]], 0, 1, 0.6),
      range("angle", "Angle", "Shape", [[1, "angle"]], 0, 360, 0, 1),
      range("blur", "Bleed", "Texture", [[0, "blueIntensity"]], 0, 100, 40, 1),
    ]
  ),
];
