import type { Font } from "opentype.js";

/**
 * What a layout draws, part by part, for making it into a designed frame.
 *
 * A layout draws one SVG for the Studio's preview and file. To put it on the
 * board as a frame of its own layers instead (layoutFrame.ts), the same
 * drawing is run once more with this tape running: each part it draws (a
 * block of words, a box, a circle, a star, the picture) is noted as well,
 * with what a layer needs to stand for it. Anything without a layer of its
 * own (a decoration, a gradient, an arrow) is kept as SVG.
 */

export type Op =
  | {
      align: "center" | "left" | "right";
      fill: string;
      font: Font | null;
      h: number;
      kind: "text";
      lead: number;
      size: number;
      text: string;
      track: number;
      upper: boolean;
      w: number;
      x: number;
      y: number;
    }
  | {
      fill: string;
      h: number;
      kind: "rect";
      radius: number;
      w: number;
      x: number;
      y: number;
    }
  | { fill: string; kind: "circle"; r: number; x: number; y: number }
  | { fill: string; kind: "star"; r: number; x: number; y: number }
  | {
      /** A border laid inside the picture's edge, and its color. */
      border?: number;
      borderColor?: string;
      empty: string;
      fit: "contain" | "cover";
      h: number;
      kind: "photo";
      radius: number;
      /** Which picture: 0 the main one, 1 on the first of the "photos". */
      slot?: number;
      /** A picture of the layout's own (a template's), by its address. */
      url?: string;
      shape: "circle" | "rect";
      w: number;
      x: number;
      y: number;
    }
  | { kind: "svg"; svg: string }
  /** The parts noted until the matching end go in one auto-layout stack. */
  | { gap: number; kind: "stackStart"; w: number; x: number; y: number }
  | { kind: "stackEnd" };

let tape: Op[] | null = null;
let quiet = 0;
/** Where a part drawn inside `shifted` really sits: its offset on the page. */
let shift = { x: 0, y: 0 };

const shiftOp = (op: Op): Op => {
  if (!(shift.x || shift.y)) {
    return op;
  }
  if (op.kind === "svg") {
    return {
      kind: "svg",
      svg: `<g transform="translate(${shift.x} ${shift.y})">${op.svg}</g>`,
    };
  }
  if (op.kind === "stackEnd") {
    return op;
  }
  return { ...op, x: op.x + shift.x, y: op.y + shift.y };
};

/**
 * A drawing set somewhere else on the page: drawn from its own origin, moved
 * to (dx, dy), and its parts noted where they land, so a piece drawn inside
 * another (a business card on a guideline page) still becomes layers.
 */
export const shifted = (dx: number, dy: number, draw: () => string): string => {
  const was = shift;
  shift = { x: was.x + dx, y: was.y + dy };
  try {
    return `<g transform="translate(${dx} ${dy})">${draw()}</g>`;
  } finally {
    shift = was;
  }
};

/**
 * Notes a part, while a frame is being made from a layout, and returns a
 * marker to put in front of its SVG. The frame takes the parts in the order
 * their markers appear in the finished drawing, not the order they were
 * made: a button's label is set before its box but drawn over it, and a
 * headline set once only to measure it never reaches the drawing at all.
 */
export const note = (op: Op): string => {
  if (!tape || quiet > 0) {
    return "";
  }
  tape.push(shiftOp(op));
  return `<!--part:${tape.length - 1}-->`;
};

/** Draws without noting: a part drawn as the inside of another (a picture's clip). */
export const quietly = <T>(draw: () => T): T => {
  quiet += 1;
  try {
    return draw();
  } finally {
    quiet -= 1;
  }
};

/**
 * Parts that read as one column (a running head, a title, its words) drawn
 * so a frame made from them holds them in an auto-layout stack: edit a line
 * and the ones under it move down (config/stackLayout.ts).
 */
export const stacked = (
  box: { w: number; x: number; y: number },
  gap: number,
  draw: () => string
): string =>
  note({ gap, kind: "stackStart", ...box }) +
  draw() +
  note({ kind: "stackEnd" });

/** SVG with no layer of its own: noted as it is, and returned to draw. */
export const raw = (svg: string): string =>
  svg ? note({ kind: "svg", svg }) + svg : svg;

const MARKER = /<!--part:(\d+)-->/g;

/** Runs a drawing with the tape on, and hands back its parts in drawn order. */
export const recording = (draw: () => string): Op[] => {
  const was = tape;
  tape = [];
  try {
    const svg = draw();
    const parts = tape;
    return [...svg.matchAll(MARKER)].flatMap(([, n]) => {
      const op = parts[Number(n)];
      return op ? [op] : [];
    });
  } finally {
    tape = was;
  }
};

/**
 * The face each loaded font stands for, as a font ref, and its weight: a
 * frame's text layers are set in the face the layout asked for (an Adobe
 * face included, which a board can set though the drawing can't outline it).
 */
export const faceOf = new WeakMap<Font, { family: string; weight: number }>();
