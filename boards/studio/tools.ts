import { COVER_TOOL_ID } from "./covers/coverSettings";
import { backdropTool } from "./generators/backdrop";
import { blobsTool } from "./generators/blobs";
import { brandDrawingsTool } from "./generators/brandDrawings";
import { contoursTool } from "./generators/contours";
import { coverPatternTool } from "./generators/coverPattern";
import { ditherTool } from "./generators/dither";
import { flowTool } from "./generators/flow";
import { gradientTool } from "./generators/gradient";
import { gridBoxesTool } from "./generators/gridBoxes";
import { halftoneTool } from "./generators/halftone";
import { isoBlocksTool } from "./generators/isoBlocks";
import { lineWavesTool } from "./generators/lineWaves";
import { liquidTool } from "./generators/liquid";
import { logoTypeTool } from "./generators/logoType";
import { meshTool } from "./generators/mesh";
import { mosaicTool } from "./generators/mosaic";
import { packingTool } from "./generators/packing";
import { patternTool } from "./generators/pattern";
import { pixelCloudTool } from "./generators/pixelCloud";
import { pixelFieldTool } from "./generators/pixelField";
import { radialTool } from "./generators/radial";
import { shapesTool } from "./generators/shapes";
import { tilesTool } from "./generators/tiles";
import { typeEchoTool } from "./generators/typeEcho";
import { warpGridTool } from "./generators/warpGrid";
import { withCompositing } from "./imageComposite";
import { brandLayoutsTool } from "./layouts/brandLayouts";
import { guideLayoutsTool } from "./layouts/guideLayouts";
import { socialLayoutsTool } from "./layouts/socialLayouts";
import { templatesTool } from "./layouts/templates";
import type { ImageTool, StudioParam, StudioValues } from "./types";

/** Every image tool in the Studio, in the order the panel lists them. */
export const IMAGE_TOOLS: ImageTool[] = [
  backdropTool,
  meshTool,
  liquidTool,
  patternTool,
  coverPatternTool,
  blobsTool,
  gradientTool,
  mosaicTool,
  flowTool,
  ditherTool,
  gridBoxesTool,
  pixelFieldTool,
  pixelCloudTool,
  brandDrawingsTool,
  halftoneTool,
  typeEchoTool,
  radialTool,
  shapesTool,
  lineWavesTool,
  isoBlocksTool,
  tilesTool,
  contoursTool,
  warpGridTool,
  packingTool,
]
  .map(withCompositing)
  // Layouts have a picture of their own to place, not one to composite over.
  .concat([
    // A logo: drawn alone, with nothing under it to composite over.
    logoTypeTool,
    socialLayoutsTool,
    templatesTool,
    brandLayoutsTool,
    guideLayoutsTool,
  ]);

/** Neutral colors for when no brand is chosen. */
export interface StudioToolInfo {
  blurb: string;
  group: "3D" | "Color" | "Covers" | "Images" | "Layouts" | "Shaders" | "Type";
  id: string;
  name: string;
}

/** Every tool, for the Studio's list and the insert palette. */
export const STUDIO_TOOLS: StudioToolInfo[] = [
  ...IMAGE_TOOLS.map(({ blurb, group, id, name }) => ({
    blurb,
    group: group ?? ("Images" as const),
    id,
    name,
  })),
  {
    blurb:
      "Coolors-style palettes: Space for a new one, lock colors, harmonies, from a photo, save to the brand.",
    group: "Color",
    id: "palette",
    name: "Palette Generator",
  },
  {
    blurb:
      "A palette grown from one color in OKLCH: balanced, companion, sequential or diverging, with neutrals and a color-vision check.",
    group: "Color",
    id: "scheme",
    name: "Palette Builder",
  },
  {
    blurb:
      "Tints and shades, 50 to 950, of every brand color, as CSS, Tailwind or JSON.",
    group: "Color",
    id: "ramps",
    name: "Color Ramps",
  },
  {
    blurb:
      "Text styles and spacing steps in the brand fonts: sizes, weights, leading, tracking, case. Saves to the kit and its DESIGN.md.",
    group: "Type",
    id: "type-scale",
    name: "Type & Spacing Scale",
  },
  {
    blurb:
      "The shader library in the Studio: run the selected layers (text, shapes, pictures) or any picture through a stack of shaders, then add it to the frame.",
    group: "Shaders",
    id: "shader",
    name: "Shader Builder",
  },
  {
    blurb:
      "Any picture through a filter: print, paint, screen and film looks. Set its controls, save it as yours, then add the picture.",
    group: "Shaders",
    id: "filters",
    name: "Filter Studio",
  },
  {
    blurb:
      "An SVG pushed out into a solid and lit in glass, chrome or gold. Turn it by dragging or let it spin, then add the picture at full size.",
    group: "3D",
    id: "svg-3d",
    name: "3D SVG Studio",
  },
  {
    blurb:
      "A picture on a phone, tablet, laptop, monitor, poster, framed print, card or book. Turn it, light it, shadow it, then add it.",
    group: "3D",
    id: "mockups",
    name: "Mockup Studio",
  },
  {
    blurb:
      "One idea drawn as one picture, for the top of a story: say what it is about, pick from a few, change what is not right. Costs a few cents a picture.",
    group: "Covers",
    id: COVER_TOOL_ID,
    name: "Story Covers",
  },
];

export const DEFAULT_PALETTE = [
  "#1e3dff",
  "#ff6b4a",
  "#ffd166",
  "#0b0f1a",
  "#f6f4ef",
];

export const defaultsOf = (params: StudioParam[]): StudioValues =>
  Object.fromEntries(
    params.map((p) => {
      if (p.type === "seed") {
        return [p.key, 1];
      }
      if (p.type === "image") {
        return [p.key, null];
      }
      if (
        p.type === "colors" ||
        p.type === "remap" ||
        p.type === "tiles" ||
        p.type === "meshPoints" ||
        p.type === "letters" ||
        p.type === "photos" ||
        p.type === "studio" ||
        p.type === "svg" ||
        p.type === "instances"
      ) {
        return [p.key, ""];
      }
      return [p.key, p.default];
    })
  );
