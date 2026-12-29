import type { StudioParam, StudioSection, StudioValues } from "../types";
import { COUNT_ART, NUMBER_ART } from "./brandDrawingCardArt";
import { DRAWINGS, type DrawingKind } from "./brandDrawingShapes";

/**
 * Brand Drawings' settings: which drawing, its own pattern (every number the
 * Data Card fixes, with the card's value as the default), its lines and
 * colors, the repeat, and its size and place in each tile.
 */

const kindOf = (v: StudioValues) => (v.drawing ?? "flow") as DrawingKind;

const is =
  (...kinds: DrawingKind[]) =>
  (v: StudioValues) =>
    kinds.includes(kindOf(v));

const inSet = (set: ReadonlySet<string>) => (v: StudioValues) =>
  set.has(kindOf(v));

const range = (
  key: string,
  label: string,
  min: number,
  max: number,
  value: number,
  extra: Partial<Extract<StudioParam, { type: "range" }>> = {}
): StudioParam => ({
  default: value,
  key,
  label,
  max,
  min,
  type: "range",
  ...extra,
});

export const BRAND_DRAWING_SECTIONS: StudioSection[] = [
  {
    blurb:
      "The drawing's own shapes. The defaults are the Data Card's, so an untouched drawing matches the cards on the site.",
    id: "pattern",
    open: true,
    title: "Pattern",
  },
  {
    blurb: "Line color, accent, width and dashes.",
    id: "lines",
    open: true,
    title: "Lines and color",
  },
  {
    blurb:
      "The drawing as a tile, repeated across and down, with gaps, a brick or half-drop offset, and every other tile flipped or turned.",
    id: "repeat",
    title: "Repeat",
  },
  {
    blurb:
      "How big the drawing is in each tile, where it sits, and how far it turns.",
    id: "place",
    title: "Scale and place",
  },
  {
    blurb: "A solid color behind the drawing. Off, the SVG is see-through.",
    enable: "fill",
    id: "ground",
    title: "Background",
  },
];

const PATTERN: StudioParam[] = [
  // Flow Lines
  range("flowAcross", "Lines across", 2, 120, 15),
  range("flowLength", "Line length (%)", 10, 300, 100, { step: 5 }),
  range("flowCurrent", "Current tightness", 1, 40, 7, { step: 0.5 }),
  range("flowTurn", "How far lines turn (%)", 0, 300, 100, { step: 5 }),
  range("flowAngle", "Lean (°)", -180, 180, 0, { step: 5 }),
  // Dot Grid
  range("dotsAcross", "Dots across", 2, 80, 5),
  range("dotsFilled", "Filled dots (of 100)", 0, 100, 10),
  {
    default: "order",
    key: "dotsOrder",
    label: "Filled dots",
    options: [
      { label: "In reading order", value: "order" },
      { label: "Scattered", value: "scattered" },
    ],
    type: "select",
  },
  range("dotsSize", "Dot size (% of spacing)", 5, 150, 60, { step: 5 }),
  {
    default: true,
    key: "dotsEmpty",
    label: "Show empty dots",
    type: "checkbox",
  },
  // Network
  range("netPoints", "Points", 3, 200, 10),
  range("netLinks", "Lines from each point", 0, 8, 2),
  range("netDot", "Point size", 0, 10, 1.6, { step: 0.1 }),
  {
    default: true,
    key: "netLead",
    label: "Lead point in accent",
    type: "checkbox",
  },
  range("netLeadSize", "Lead point size", 0, 16, 3.2, { step: 0.1 }),
  range("netMargin", "Space from the edge", 0, 40, 8),
  // Layers
  range("layersCount", "Sheets", 1, 40, 5),
  range("layersGap", "Space between sheets (0 = card's)", 0, 30, 0, {
    step: 0.5,
  }),
  range("layersWidth", "Sheet width", 10, 100, 60),
  range("layersDepth", "Sheet depth", 2, 80, 24),
  range("layersBase", "Bottom sheet's height", 20, 100, 82),
  {
    default: true,
    key: "layersArrow",
    label: "Arrow pointing up",
    type: "checkbox",
  },
  // Bubbles
  {
    default: "10, 20, 70",
    key: "bubblesNumbers",
    label: "Bubble sizes (up to 6 numbers)",
    type: "text",
  },
  range("bubblesSize", "Biggest bubble", 4, 60, 26),
  range("bubblesMin", "Smallest bubble", 0, 30, 5),
  range("bubblesSpread", "Spread (%)", 0, 200, 100, { step: 5 }),
  range("bubblesFill", "Fill strength (%)", 0, 100, 35),
  // Steps
  {
    default: "10, 20, 70",
    key: "stepsNumbers",
    label: "Step heights",
    type: "text",
  },
  {
    default: "typed",
    key: "stepsOrder",
    label: "Step order",
    options: [
      { label: "As typed", value: "typed" },
      { label: "Rising", value: "rising" },
      { label: "Falling", value: "falling" },
    ],
    type: "select",
  },
  range("stepsFill", "Fill strength (%)", 0, 100, 30),
  // Target
  range("targetRings", "Rings", 1, 60, 5),
  range("targetSize", "Outer ring", 5, 70, 46),
  range("targetInner", "Inner ring (% of outer)", 0, 95, 0),
  range("targetDot", "Center dot", 0, 20, 2.4, { step: 0.1 }),
  // The rest of the card's drawings share the card's two inputs.
  {
    default: "10, 20, 70",
    key: "cardNumbers",
    label: "Numbers",
    type: "text",
  },
  range("cardAmount", "Amount", 1, 30, 5),
  // Cloud
  {
    count: 2,
    key: "cloudColors",
    label: "Cloud colors, deepest to lightest",
    max: 6,
    shown: true,
    type: "colors",
  },
  {
    default: "bottom",
    key: "cloudFrom",
    label: "Cloud rises from",
    options: ["bottom", "top", "left", "right", "center", "all"].map(
      (value) => ({
        label:
          value === "all"
            ? "Everywhere"
            : value.charAt(0).toUpperCase() + value.slice(1),
        value,
      })
    ),
    type: "select",
  },
  range("cloudDensity", "Cloud density", 0, 100, 50),
];

/** The card drawings' shared settings, and which drawings show each. */
const SHARED: Record<string, (v: StudioValues) => boolean> = {
  cardAmount: inSet(COUNT_ART),
  cardNumbers: inSet(NUMBER_ART),
};

/** Which drawing each pattern setting belongs to, by its key's start. */
const OWNER: [string, DrawingKind][] = [
  ["flow", "flow"],
  ["dots", "dots"],
  ["net", "network"],
  ["layers", "layers"],
  ["bubbles", "bubbles"],
  ["steps", "steps"],
  ["target", "target"],
  ["cloud", "cloud"],
];

const ownerOf = (key: string): DrawingKind =>
  OWNER.find(([start]) => key.startsWith(start))?.[1] ?? "flow";

export const BRAND_DRAWING_PARAMS: StudioParam[] = [
  {
    default: "flow",
    key: "drawing",
    label: "Drawing",
    options: DRAWINGS.map((d) => ({
      label: d.meaning ? `${d.label} (${d.meaning})` : d.label,
      value: d.value,
    })),
    type: "select",
  },
  ...PATTERN.map(
    (p): StudioParam => ({
      ...p,
      section: "pattern",
      when:
        p.key === "netLeadSize"
          ? (v) => is("network")(v) && v.netLead !== false
          : (SHARED[p.key] ?? is(ownerOf(p.key))),
    })
  ),
  {
    auto: (_v, palette, brand) => brand?.ink ?? palette.at(-2) ?? "#121210",
    default: "",
    key: "lineColor",
    label: "Line color",
    section: "lines",
    type: "color",
  },
  {
    auto: (_v, palette, brand) => brand?.accent ?? palette[0] ?? "#f8c63d",
    default: "",
    key: "accentColor",
    label: "Accent color",
    section: "lines",
    type: "color",
    when: (v) => !is("flow", "layers")(v),
  },
  range("lineWidth", "Line width (px)", 0.25, 40, 2, {
    section: "lines",
    step: 0.25,
  }),
  {
    default: "solid",
    key: "lineStyle",
    label: "Line style",
    options: [
      { label: "Solid", value: "solid" },
      { label: "Dashed", value: "dashed" },
      { label: "Dotted", value: "dotted" },
    ],
    section: "lines",
    type: "select",
  },
  range("cols", "Repeat across", 1, 40, 1, { section: "repeat" }),
  range("rows", "Repeat down", 1, 40, 1, { section: "repeat" }),
  range("gap", "Gap between tiles (px)", 0, 600, 0, { section: "repeat" }),
  {
    default: "none",
    key: "stagger",
    label: "Offset",
    options: [
      { label: "None (grid)", value: "none" },
      { label: "Brick: every other row moves half across", value: "rows" },
      {
        label: "Half drop: every other column moves half down",
        value: "columns",
      },
    ],
    section: "repeat",
    type: "select",
  },
  {
    default: "none",
    key: "flip",
    label: "Flip every other tile",
    options: [
      { label: "No", value: "none" },
      { label: "Across (mirror)", value: "across" },
      { label: "Up and down", value: "down" },
      { label: "Both", value: "both" },
    ],
    section: "repeat",
    type: "select",
  },
  range("turnEvery", "Turn every other tile (°)", 0, 360, 0, {
    section: "repeat",
    step: 15,
  }),
  {
    default: false,
    key: "vary",
    label: "Shuffle each tile differently",
    section: "repeat",
    type: "checkbox",
  },
  {
    default: true,
    key: "clip",
    label: "Crop to each tile",
    section: "repeat",
    type: "checkbox",
  },
  range("scale", "Drawing size (%)", 5, 600, 100, {
    section: "place",
    step: 5,
  }),
  {
    default: "auto",
    key: "fit",
    label: "In each tile",
    options: [
      { label: "As the card does", value: "auto" },
      { label: "Show the whole drawing", value: "fit" },
      { label: "Fill the tile and crop", value: "fill" },
    ],
    section: "place",
    type: "select",
  },
  {
    default: "center",
    key: "anchor",
    label: "Sits at",
    options: [
      "center",
      "top",
      "bottom",
      "left",
      "right",
      "top-left",
      "top-right",
      "bottom-left",
      "bottom-right",
    ].map((value) => ({
      label: value.charAt(0).toUpperCase() + value.slice(1).replace("-", " "),
      value,
    })),
    section: "place",
    type: "select",
  },
  range("moveX", "Move across (% of tile)", -100, 100, 0, { section: "place" }),
  range("moveY", "Move down (% of tile)", -100, 100, 0, { section: "place" }),
  range("rotate", "Turn (°)", -180, 180, 0, { section: "place", step: 5 }),
  range("margin", "Margin around it all (px)", 0, 800, 0, { section: "place" }),
  {
    default: false,
    key: "fill",
    label: "Fill the background",
    section: "ground",
    type: "checkbox",
  },
  {
    auto: (_v, _palette, brand) => brand?.background ?? "#ffffff",
    default: "",
    key: "bg",
    label: "Background",
    section: "ground",
    type: "color",
  },
  { key: "seed", label: "Shuffle", type: "seed" },
];
