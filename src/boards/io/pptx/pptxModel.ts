import { at, attr, type ColorMap, type Theme } from "./pptxXml";

/**
 * What is read out of a PowerPoint file (readPptx.ts), before it is made into
 * layers (pptxItems.ts). Sizes are PowerPoint's own units: EMU, 914400 to the
 * inch.
 */

export interface PptxBox {
  height: number;
  width: number;
  x: number;
  y: number;
}

export interface PptxRun {
  bold: boolean;
  italic: boolean;
  text: string;
}

export interface PptxParagraph {
  bullet: boolean;
  runs: PptxRun[];
}

export interface PptxText {
  align: "center" | "left" | "right";
  box: PptxBox;
  cap: boolean;
  color: string | null;
  /** The face's name, as PowerPoint has it. */
  font: string | null;
  kind: "text";
  /** A multiple of the size. */
  lineHeight: number;
  /** The slide's own words, and not its layout's or master's. */
  own: boolean;
  paragraphs: PptxParagraph[];
  /** The placeholder it fills: title, subTitle, body…; null for a text box. */
  role: string | null;
  rotation: number;
  /** In points. */
  size: number;
  /** Letter spacing, in em. */
  spacing: number;
  valign: "bottom" | "middle" | "top";
}

/** One step of an outline, its points as fractions of the shape's box. */
export interface PptxStep {
  op: "C" | "L" | "M" | "Q" | "Z";
  points: number[];
}

export interface PptxShape {
  box: PptxBox;
  /** A line's two ends, as fractions of its box. */
  ends?: [number, number, number, number];
  fill: string | null;
  kind: "shape";
  /** A freeform's outline. */
  outline?: PptxStep[];
  /** A rounded corner, as a part of the shorter side. */
  radius: number;
  rotation: number;
  stroke: string | null;
  strokeWidth: number;
  tool: "ellipse" | "line" | "rect" | "rounded" | "triangle" | "vector";
}

export interface PptxPicture {
  box: PptxBox;
  kind: "picture";
  /** The picture's file inside the PowerPoint file. */
  path: string;
  rotation: number;
}

export type PptxElement = PptxPicture | PptxShape | PptxText;

export interface PptxSlide {
  background: string;
  elements: PptxElement[];
  name: string;
}

export interface PptxDeck {
  /** Every file in it, by path: the pictures are taken from here. */
  files: Record<string, Uint8Array>;
  /** The slides are the template's layouts: it had no slides of its own. */
  fromLayouts: boolean;
  height: number;
  /** Parts left out: charts, tables, shapes with no plain equal. */
  skipped: number;
  slides: PptxSlide[];
  width: number;
}

export interface Part {
  dir: string;
  doc: Document;
  rels: Map<string, { target: string; type: string }>;
}

export interface Ctx {
  deck: PptxDeck;
  defaults: Element | null;
  map: ColorMap;
  /** The slide (or layout) itself, then what it is drawn over. */
  parts: Part[];
  theme: Theme;
}

export interface Holder {
  idx: string | null;
  type: string;
}

export const holderOf = (el: Element): Holder | null => {
  const ph = at(el, "nvSpPr", "nvPr", "ph") ?? at(el, "nvPicPr", "nvPr", "ph");
  return ph ? { idx: attr(ph, "idx"), type: attr(ph, "type") ?? "body" } : null;
};

export const familyOf = (type: string): string => {
  if (type === "title" || type === "ctrTitle") {
    return "title";
  }
  return type === "subTitle" || type === "obj" ? "body" : type;
};
