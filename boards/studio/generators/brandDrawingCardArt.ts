import type { StudioValues } from "../types";
import type { DrawShape } from "./brandDrawingShapes";
import {
  arcs,
  bars,
  circles,
  coil,
  columns,
  donut,
  funnel,
  gauge,
  globe,
  lineChart,
  orbits,
  radar,
  rays,
  rings,
  scatter,
  stripes,
  venn,
  waves,
} from "./cardArtCharts";
import {
  barcode,
  box,
  cloud,
  cross,
  cubes,
  grid,
  halves,
  hatch,
  pixels,
  sine,
  spiral,
  squares,
  sunburst,
  tiles,
  triangles,
  zigzag,
} from "./cardArtPatterns";
import { type Art, num } from "./cardArtPrimitives";

/**
 * The rest of the Data Card's drawings (its Drawing function, DataCard in
 * the Framer project), on the same 100 by 100 square with the card's own
 * numbers: Rings to Barcode. They share the card's two inputs, Numbers and
 * Amount, and Cloud has its colors, side and density. The brand guide's
 * seven, with a setting for every number, are in brandDrawingShapes.ts.
 *
 * Curves the tool can't draw as one shape (arcs, ovals, a column's round
 * foot) are traced as polygons, close enough that the joins don't show.
 */

export type CardArtKind =
  | "arcs"
  | "barcode"
  | "bars"
  | "box"
  | "circles"
  | "cloud"
  | "coil"
  | "columns"
  | "cross"
  | "cubes"
  | "donut"
  | "funnel"
  | "gauge"
  | "globe"
  | "grid"
  | "halves"
  | "hatch"
  | "line"
  | "orbits"
  | "pixels"
  | "radar"
  | "rays"
  | "rings"
  | "scatter"
  | "sine"
  | "spiral"
  | "squares"
  | "stripes"
  | "sunburst"
  | "tiles"
  | "triangles"
  | "venn"
  | "waves"
  | "zigzag";

/** In the card's Drawing list order; the label is the card's name. */
export const CARD_ART: { label: string; value: CardArtKind }[] = [
  { label: "Rings", value: "rings" },
  { label: "Globe", value: "globe" },
  { label: "Circle Grid", value: "circles" },
  { label: "Loose Circles", value: "orbits" },
  { label: "Arcs", value: "arcs" },
  { label: "Coil", value: "coil" },
  { label: "Columns", value: "columns" },
  { label: "Bars", value: "bars" },
  { label: "Rays", value: "rays" },
  { label: "Stripes", value: "stripes" },
  { label: "Wave Ball", value: "waves" },
  { label: "Donut", value: "donut" },
  { label: "Line Chart", value: "line" },
  { label: "Radar", value: "radar" },
  { label: "Gauge", value: "gauge" },
  { label: "Funnel", value: "funnel" },
  { label: "Venn", value: "venn" },
  { label: "Scatter", value: "scatter" },
  { label: "Square Grid", value: "grid" },
  { label: "Cubes", value: "cubes" },
  { label: "Wire Box", value: "box" },
  { label: "Nested Squares", value: "squares" },
  { label: "Sunburst", value: "sunburst" },
  { label: "Spiral", value: "spiral" },
  { label: "Wave Lines", value: "sine" },
  { label: "Zigzag", value: "zigzag" },
  { label: "Hatch", value: "hatch" },
  { label: "Cross Grid", value: "cross" },
  { label: "Arc Tiles", value: "tiles" },
  { label: "Pixels", value: "pixels" },
  { label: "Triangles", value: "triangles" },
  { label: "Half Circles", value: "halves" },
  { label: "Cloud", value: "cloud" },
  { label: "Barcode", value: "barcode" },
];

/** Drawings that read the Numbers field. */
export const NUMBER_ART = new Set<CardArtKind>([
  "bars",
  "circles",
  "columns",
  "donut",
  "funnel",
  "gauge",
  "line",
  "radar",
  "rays",
  "rings",
  "venn",
]);

/** Drawings that read the Amount. */
export const COUNT_ART = new Set<CardArtKind>([
  "arcs",
  "barcode",
  "circles",
  "cloud",
  "coil",
  "cross",
  "cubes",
  "globe",
  "grid",
  "halves",
  "hatch",
  "orbits",
  "pixels",
  "scatter",
  "sine",
  "spiral",
  "squares",
  "stripes",
  "sunburst",
  "tiles",
  "triangles",
  "waves",
  "zigzag",
]);

/** The card crops these to fill their space ("slice", or stretched). */
export const CARD_FILLS = new Set<CardArtKind>([
  "arcs",
  "barcode",
  "cloud",
  "cross",
  "cubes",
  "grid",
  "halves",
  "hatch",
  "orbits",
  "pixels",
  "sine",
  "stripes",
  "tiles",
  "triangles",
  "zigzag",
]);

/** Drawings a shuffle changes. */
export const CARD_SHUFFLED = new Set<CardArtKind>([
  "arcs",
  "barcode",
  "cloud",
  "cubes",
  "halves",
  "orbits",
  "pixels",
  "scatter",
  "squares",
  "tiles",
  "triangles",
]);

const ARTS: Record<CardArtKind, Art> = {
  arcs,
  barcode,
  bars,
  box,
  circles,
  cloud,
  coil,
  columns,
  cross,
  cubes,
  donut,
  funnel,
  gauge,
  globe,
  grid,
  halves,
  hatch,
  line: lineChart,
  orbits,
  pixels,
  radar,
  rays,
  rings,
  scatter,
  sine,
  spiral,
  squares,
  stripes,
  sunburst,
  tiles,
  triangles,
  venn,
  waves,
  zigzag,
};

const SEPARATORS = /[\s,;]+/;

/** One of the card's drawings on its 100 by 100 square. */
export const cardArtShapes = (
  kind: CardArtKind,
  v: StudioValues,
  seed: number
): DrawShape[] => {
  const found = String(v.cardNumbers ?? "10, 20, 70")
    .split(SEPARATORS)
    .map((part) => Number.parseFloat(part))
    .filter((value) => Number.isFinite(value) && value >= 0);
  const values = found.length > 0 ? found : [10, 20, 70];
  const count = num(v.cardAmount, 5);
  return ARTS[kind]({
    amount: Math.round(count),
    count,
    seed,
    top: Math.max(...values, 1),
    v,
    values,
  });
};
