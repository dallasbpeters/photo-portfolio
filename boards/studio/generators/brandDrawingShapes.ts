import type { StudioValues } from "../types";
import {
  CARD_ART,
  CARD_FILLS,
  CARD_SHUFFLED,
  type CardArtKind,
  cardArtShapes,
} from "./brandDrawingCardArt";

/**
 * The brand's card drawings: the guide's seven (Flow Lines, Dot Grid,
 * Network, Layers, Bubbles, Steps, Target) here, and the rest of the card's
 * in brandDrawingCardArt.ts. Drawn the way the Data Card on the viaskai site draws them
 * (its Drawing function, Cards/DataCard.tsx in the Framer project): each on a
 * 100 by 100 square, with the same numbers, so a drawing made here matches
 * the one on a card. Every number the card fixes is a setting here, and the
 * defaults are the card's, so an untouched drawing is the card's drawing.
 *
 * Shapes name their paint by role ("line" or "accent"), and the tool turns
 * the roles into colors, line widths and dashes (brandDrawings.ts).
 */

export type GuideDrawingKind =
  | "bubbles"
  | "dots"
  | "flow"
  | "layers"
  | "network"
  | "steps"
  | "target";

/** Every drawing: the guide's seven, then the rest of the card's. */
export type DrawingKind = CardArtKind | GuideDrawingKind;

/** The guide's seven, in the order it tells their story. */
const GUIDE_DRAWINGS: {
  label: string;
  meaning: string;
  value: GuideDrawingKind;
}[] = [
  { label: "Flow Lines", meaning: "the mess", value: "flow" },
  { label: "Dot Grid", meaning: "your data", value: "dots" },
  { label: "Network", meaning: "sources", value: "network" },
  { label: "Layers", meaning: "drafts", value: "layers" },
  { label: "Bubbles", meaning: "people", value: "bubbles" },
  { label: "Steps", meaning: "progress", value: "steps" },
  { label: "Target", meaning: "the decision", value: "target" },
];

/**
 * Every drawing the Data Card makes. A card drawing has no story of its
 * own in the guide, so its meaning is empty.
 */
export const DRAWINGS: {
  label: string;
  meaning: string;
  value: DrawingKind;
}[] = [...GUIDE_DRAWINGS, ...CARD_ART.map((art) => ({ ...art, meaning: "" }))];

/** One of the guide's seven, with a setting for every number. */
export const isGuideDrawing = (kind: DrawingKind): kind is GuideDrawingKind =>
  GUIDE_DRAWINGS.some((d) => d.value === kind);

export const drawingKindOf = (value: unknown): DrawingKind =>
  DRAWINGS.find((d) => d.value === value)?.value ?? "flow";

export type Paint = "accent" | "line" | null;

export type DrawShape = (
  | { r: number; t: "circle"; x: number; y: number }
  | { t: "line"; x1: number; x2: number; y1: number; y2: number }
  | { closed: boolean; pts: number[]; t: "poly" }
) & {
  /** A color of its own, over its paint's (Cloud's colors). */
  color?: string;
  /** The layers' arrow: dashed even when the lines are solid. */
  dashed?: boolean;
  fill?: Paint;
  /** 0–1, for a fill that lets the lines show through. */
  fillOpacity?: number;
  stroke?: Paint;
  /** Solid even when the lines are dashed (a donut's part, a gauge's fill). */
  plain?: boolean;
  /** A line width on the 100 by 100 square, so it grows with the drawing. */
  unitWidth?: number;
  /** Times the line width (the card's thick lines are twice as wide). */
  widthScale?: number;
};

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

const num = (value: unknown, fallback: number): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
};

/** The card's small repeatable random numbers, so a shuffle matches it. */
const randomOf = (seed: number) => {
  let state = Math.floor(seed) * 9301 + 49_297;
  return () => {
    state = (state * 9301 + 49_297) % 233_280;
    return state / 233_280;
  };
};

const SEPARATORS = /[\s,;]+/;

/** The numbers typed in a field, as the card reads them. */
export const numbersOf = (text: unknown, fallback: number[]): number[] => {
  const found = String(text ?? "")
    .split(SEPARATORS)
    .map((part) => Number.parseFloat(part))
    .filter((value) => Number.isFinite(value) && value >= 0);
  return found.length > 0 ? found : fallback;
};

const CARD_NUMBERS = [10, 20, 70];

/** Where each bubble goes, biggest first: the card's places. */
const BUBBLE_PLACES = [
  [64, 34],
  [32, 62],
  [15, 87],
  [80, 80],
  [36, 18],
  [90, 56],
] as const;

/** Short lines that turn with a hidden current. */
const flow = (v: StudioValues, seed: number): DrawShape[] => {
  const side = clamp(Math.round(num(v.flowAcross, 15)), 2, 120);
  const step = 100 / side;
  const shift = seed * 1.7;
  const wave = num(v.flowCurrent, 7) / 100;
  const turn = (num(v.flowTurn, 100) / 100) * Math.PI;
  // 100% is the card's length: five twelfths of a cell each side.
  const half = (step / 2.4) * (num(v.flowLength, 100) / 100);
  const tilt = (num(v.flowAngle, 0) * Math.PI) / 180;
  const shapes: DrawShape[] = [];
  for (let row = 0; row < side; row += 1) {
    for (let column = 0; column < side; column += 1) {
      const cx = step / 2 + column * step;
      const cy = step / 2 + row * step;
      const angle =
        Math.sin(cx * wave + shift) * Math.cos(cy * wave - shift) * turn + tilt;
      const dx = Math.cos(angle) * half;
      const dy = Math.sin(angle) * half;
      shapes.push({
        stroke: "line",
        t: "line",
        x1: cx - dx,
        x2: cx + dx,
        y1: cy - dy,
        y2: cy + dy,
      });
    }
  }
  return shapes;
};

/** The dots filled: the first in reading order, or scattered by the seed. */
const filledDots = (
  total: number,
  filled: number,
  scatter: boolean,
  seed: number
) => {
  const order = Array.from({ length: total }, (_, i) => i);
  if (scatter) {
    const random = randomOf(seed);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const k = Math.floor(random() * (i + 1));
      [order[i], order[k]] = [order[k] ?? 0, order[i] ?? 0];
    }
  }
  return new Set(order.slice(0, filled));
};

/** A grid of dots. Some of each 100 are filled with the accent. */
const dots = (v: StudioValues, seed: number): DrawShape[] => {
  const side = clamp(Math.round(num(v.dotsAcross, 5)), 2, 80);
  const step = 92 / side;
  const share = clamp(num(v.dotsFilled, 10), 0, 100) / 100;
  const on = filledDots(
    side * side,
    Math.round(share * side * side),
    v.dotsOrder === "scattered",
    seed
  );
  const r = (step * num(v.dotsSize, 60)) / 200;
  const shapes: DrawShape[] = [];
  for (let row = 0; row < side; row += 1) {
    for (let column = 0; column < side; column += 1) {
      const filled = on.has(row * side + column);
      if (!(filled || v.dotsEmpty !== false)) {
        continue;
      }
      shapes.push({
        fill: filled ? "accent" : null,
        r,
        stroke: filled ? "accent" : "line",
        t: "circle",
        x: 4 + step / 2 + column * step,
        y: 4 + step / 2 + row * step,
      });
    }
  }
  return shapes;
};

/** Points with lines to the points nearest to them. */
const network = (v: StudioValues, seed: number): DrawShape[] => {
  const random = randomOf(seed);
  const total = clamp(Math.round(num(v.netPoints, 10)), 3, 200);
  const edge = clamp(num(v.netMargin, 8), 0, 45);
  const span = 100 - edge * 2;
  const links = clamp(Math.round(num(v.netLinks, 2)), 0, 8);
  const nodes = Array.from({ length: total }, () => [
    edge + random() * span,
    edge + random() * span,
  ]);
  const shapes: DrawShape[] = [];
  nodes.forEach(([x = 0, y = 0], i) => {
    const near = nodes
      .map(([nx = 0, ny = 0], k) => [k, (nx - x) ** 2 + (ny - y) ** 2] as const)
      .filter(([k]) => k !== i)
      .sort((a, b) => a[1] - b[1])
      .slice(0, links);
    for (const [k] of near) {
      shapes.push({
        stroke: "line",
        t: "line",
        x1: x,
        x2: nodes[k]?.[0] ?? x,
        y1: y,
        y2: nodes[k]?.[1] ?? y,
      });
    }
  });
  const dot = num(v.netDot, 1.6);
  const lead = v.netLead === false ? dot : num(v.netLeadSize, 3.2);
  nodes.forEach(([x = 0, y = 0], i) => {
    const first = i === 0 && v.netLead !== false;
    const r = first ? lead : dot;
    if (r > 0) {
      shapes.push({ fill: first ? "accent" : "line", r, t: "circle", x, y });
    }
  });
  return shapes;
};

/** Flat sheets in a pile, with an arrow that points up. */
const layers = (v: StudioValues): DrawShape[] => {
  const total = clamp(Math.round(num(v.layersCount, 5)), 1, 40);
  const set = num(v.layersGap, 0);
  const gap = set > 0 ? set : Math.min(7, 48 / total);
  const halfW = num(v.layersWidth, 60) / 2;
  const halfH = num(v.layersDepth, 24) / 2;
  const base = num(v.layersBase, 82);
  const topY = base - (total - 1) * gap;
  const shapes: DrawShape[] = [];
  for (let i = 0; i < total; i += 1) {
    const cy = base - i * gap;
    shapes.push({
      closed: true,
      pts: [50 - halfW, cy, 50, cy - halfH, 50 + halfW, cy, 50, cy + halfH],
      stroke: "line",
      t: "poly",
    });
  }
  if (v.layersArrow !== false) {
    shapes.push({
      dashed: true,
      stroke: "line",
      t: "line",
      x1: 50,
      x2: 50,
      y1: topY - halfH,
      y2: 8,
    });
    shapes.push({
      closed: false,
      pts: [44, 14, 50, 7, 56, 14],
      stroke: "line",
      t: "poly",
    });
  }
  return shapes;
};

/** Circles that stand apart. A bigger number is a bigger circle. */
const bubbles = (v: StudioValues): DrawShape[] => {
  const values = numbersOf(v.bubblesNumbers, CARD_NUMBERS);
  const top = Math.max(...values, 1);
  const biggest = num(v.bubblesSize, 26);
  const smallest = num(v.bubblesMin, 5);
  const spread = num(v.bubblesSpread, 100) / 100;
  const opacity = clamp(num(v.bubblesFill, 35), 0, 100) / 100;
  return [...values]
    .sort((a, b) => b - a)
    .slice(0, BUBBLE_PLACES.length)
    .map((value, i) => {
      const [px, py] = BUBBLE_PLACES[i] ?? [50, 50];
      return {
        fill: opacity > 0 ? ("accent" as const) : null,
        fillOpacity: opacity,
        r: Math.max(smallest, Math.sqrt(value / top) * biggest),
        stroke: "line" as const,
        t: "circle" as const,
        x: 50 + (px - 50) * spread,
        y: 50 + (py - 50) * spread,
      };
    });
};

const ordered = (values: number[], order: unknown) => {
  if (order === "rising") {
    return [...values].sort((a, b) => a - b);
  }
  return order === "falling" ? [...values].sort((a, b) => b - a) : values;
};

/** Stairs. Each step is as high as its number. */
const steps = (v: StudioValues): DrawShape[] => {
  const values = ordered(numbersOf(v.stepsNumbers, CARD_NUMBERS), v.stepsOrder);
  const top = Math.max(...values, 1);
  const step = 92 / values.length;
  const pts = [4, 96];
  values.forEach((value, i) => {
    const y = 96 - Math.max(2, (value / top) * 88);
    const x = 4 + (i + 1) * step;
    pts.push(pts.at(-2) ?? 4, y, x, y);
  });
  pts.push(pts.at(-2) ?? 96, 96);
  const opacity = clamp(num(v.stepsFill, 30), 0, 100) / 100;
  return [
    {
      closed: true,
      fill: opacity > 0 ? "accent" : null,
      fillOpacity: opacity,
      pts,
      stroke: "line",
      t: "poly",
    },
  ];
};

/** Rings closing in on one point. */
const target = (v: StudioValues): DrawShape[] => {
  const total = clamp(Math.round(num(v.targetRings, 5)), 1, 60);
  const outer = num(v.targetSize, 46);
  const inner = clamp(num(v.targetInner, 0), 0, 95) / 100;
  const shapes: DrawShape[] = [];
  for (let i = 1; i <= total; i += 1) {
    shapes.push({
      r: outer * (inner + (1 - inner) * (i / total)),
      stroke: "line",
      t: "circle",
      x: 50,
      y: 50,
    });
  }
  const dot = num(v.targetDot, 2.4);
  if (dot > 0) {
    shapes.push({ fill: "accent", r: dot, t: "circle", x: 50, y: 50 });
  }
  return shapes;
};

/** One drawing's shapes on its 100 by 100 square. */
export const drawingShapes = (
  kind: DrawingKind,
  v: StudioValues,
  seed: number
): DrawShape[] => {
  switch (kind) {
    case "bubbles":
      return bubbles(v);
    case "dots":
      return dots(v, seed);
    case "layers":
      return layers(v);
    case "network":
      return network(v, seed);
    case "steps":
      return steps(v);
    case "target":
      return target(v);
    case "flow":
      return flow(v, seed);
    default:
      return cardArtShapes(kind, v, seed);
  }
};

/** Drawings that fill their square edge to edge: the card crops them to fill. */
export const FILLS_BY_DEFAULT = new Set<DrawingKind>(["flow", ...CARD_FILLS]);

/** Drawings a shuffle changes. */
export const SHUFFLED = new Set<DrawingKind>([
  "dots",
  "flow",
  "network",
  ...CARD_SHUFFLED,
]);
