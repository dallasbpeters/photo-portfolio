import { blocksOf, markerOf } from "../../../config/richText";

/**
 * Rich text (config/richText.ts) set on a canvas, for the PNG and PDF
 * exports: each line is filled word by word, every word in its own run's
 * face (bold, italic), list items hanging their marker as the page does.
 */

export interface Segment {
  font: string;
  text: string;
  /** From the line's start. */
  x: number;
}

export interface RichLine {
  /** How far the words are set in, for the marker. */
  indent: number;
  /** The list marker, drawn hanging before the words; empty for none. */
  marker: string;
  segments: Segment[];
  width: number;
}

export interface BaseFont {
  family: string;
  size: number;
  style: string;
  weight: string;
}

const TOKENS = /\S+|\s+/g;
const BOLD = 700;

export const fontFor = (base: BaseFont, bold: boolean, italic: boolean) => {
  const weight = bold
    ? String(Math.max(BOLD, Number(base.weight) || 0))
    : base.weight;
  const style = italic ? "italic" : base.style;
  return `${style} ${weight} ${base.size}px ${base.family}`;
};

interface Word {
  font: string;
  space: boolean;
  text: string;
}

const wordsOf = (
  runs: ReturnType<typeof blocksOf>[number]["runs"],
  base: BaseFont,
  transform: (s: string) => string
): Word[] =>
  runs.flatMap((r) =>
    [...transform(r.text).matchAll(TOKENS)].map(([text]) => ({
      font: fontFor(base, r.bold, r.italic),
      space: !text.trim(),
      text,
    }))
  );

type Measure = (w: Word) => number;

/** Words grouped into rows no wider than `room`; leading spaces dropped. */
const breakWords = (words: Word[], room: number, measure: Measure) => {
  const rows: Word[][] = [];
  let current: Word[] = [];
  let used = 0;
  for (const w of words) {
    if (w.space && current.length === 0) {
      continue;
    }
    const size = measure(w);
    if (!w.space && current.length > 0 && used + size > room) {
      rows.push(current);
      current = [];
      used = 0;
    }
    current.push(w);
    used += size;
  }
  rows.push(current);
  return rows;
};

/** One row's words merged into runs of a single font, with its width. */
const segmentsOf = (row: Word[], measure: Measure) => {
  // Spaces at a line's end are not part of its width.
  while (row.at(-1)?.space) {
    row.pop();
  }
  const segments: Segment[] = [];
  let x = 0;
  for (const w of row) {
    const last = segments.at(-1);
    if (last && last.font === w.font) {
      last.text += w.text;
    } else {
      segments.push({ font: w.font, text: w.text, x });
    }
    x += measure(w);
  }
  return { segments, width: x };
};

/** The text broken into lines no wider than `width`, with their segments. */
export const richLines = (
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  body: string,
  width: number,
  base: BaseFont,
  transform: (s: string) => string = (s) => s
): RichLine[] => {
  const measure: Measure = (w) => {
    ctx.font = w.font;
    return ctx.measureText(w.text).width;
  };
  const lines: RichLine[] = [];
  for (const block of blocksOf(body)) {
    const marker = markerOf(block);
    const indent = marker ? base.size * 1.1 : 0;
    const room = Math.max(1, width - indent);
    const rows = breakWords(
      wordsOf(block.runs, base, transform),
      room,
      measure
    );
    for (const [i, row] of rows.entries()) {
      lines.push({
        indent,
        // Only the block's first line carries its marker.
        marker: i === 0 ? marker : "",
        ...segmentsOf(row, measure),
      });
    }
  }
  return lines;
};
