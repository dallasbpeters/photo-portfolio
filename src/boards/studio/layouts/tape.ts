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
      empty: string;
      fit: "contain" | "cover";
      h: number;
      kind: "photo";
      radius: number;
      shape: "circle" | "rect";
      w: number;
      x: number;
      y: number;
    }
  | { kind: "svg"; svg: string };

let tape: Op[] | null = null;
let quiet = 0;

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
  tape.push(op);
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
