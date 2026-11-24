import type { PageLine } from "./processLines";

/**
 * Where every piece of the sign-in animation is at each step, worked out
 * once from the measured page. Pure geometry, no React: the component only
 * hands these targets to motion.
 *
 * A piece is one square, BOX on a side. The page is built from the start:
 * each square appears at its own place, at the start of the words it will
 * be, in reading order; then it stretches into a bar lying exactly over
 * those words (or a chart's bar, its full height), where it stays until it
 * becomes them. A few extra pieces overhang the ends of lines: the screen
 * drops them.
 */

/** The steps, in order. */
export const STEP = { assemble: 1, collect: 0, export: 3, screen: 2 } as const;

/** Portrait, near the page's own shape, so the page fills the panel. */
export const VIEW = { height: 660, width: 560 } as const;
/** The printed sheet: A4, 1 : √2. */
export const SHEET = { height: 610, width: 431, x: 64.5, y: 25 } as const;
/** The page's middle, which everything gathers round. */
export const SHEET_MIDDLE = {
  x: SHEET.x + SHEET.width / 2,
  y: SHEET.y + SHEET.height / 2,
} as const;

/** The side of every piece's square: a mark the size of a capital. */
export const BOX = 9;
/** A bar's height while it is a draft of its line, as a share of the line. */
const BAR_SHARE_OF_LINE = 0.32;
/** Roughly how long a piece is, in drawing units, before it is split. */
const PIECE_LENGTH = 85;
const MAX_PIECES_PER_ROW = 4;
const EXTRA_GAP = 6;
/** How far a screened-out piece drops as it goes. */
const DROP = 10;

export interface PiecePlan {
  /** An overhanging piece the screen drops; it is no word of the page. */
  extra: boolean;
  id: string;
  /** Its place on its line: 0 is the line's first piece. */
  index: number;
  line: PageLine;
  /** The line's index on the page: when it turns into text. */
  lineIndex: number;
  /** Its place in reading order, across every line. */
  order: number;
  width: number;
  /** Its left edge within its line. */
  x: number;
}

export interface Target {
  opacity: number;
  scaleX: number;
  scaleY: number;
  x: number;
  y: number;
}

/**
 * Extra pieces, overhanging the end of a line until the screen drops them:
 * after which line, and how long.
 */
const EXTRA_AFTER = new Map([
  [3, 46],
  [7, 64],
  [11, 38],
  [15, 56],
]);

const piecesFor = (width: number) =>
  Math.min(MAX_PIECES_PER_ROW, Math.max(1, Math.round(width / PIECE_LENGTH)));

/**
 * A line cut into one to four pieces at word breaks, each spanning whole
 * words, so a piece starts and ends where words do.
 */
const cutAtWords = (line: PageLine) => {
  const count = Math.min(piecesFor(line.width), line.words.length);
  const target = line.width / count;
  const pieces: { width: number; x: number }[] = [];
  let [start] = line.words;
  for (const [i, word] of line.words.entries()) {
    const next = line.words[i + 1];
    const reached =
      word.x + word.width - line.x >= target * (pieces.length + 1);
    if (start && (!next || (reached && pieces.length < count - 1))) {
      pieces.push({
        width: word.x + word.width - start.x,
        x: start.x - line.x,
      });
      start = next;
    }
  }
  return pieces;
};

export const planPieces = (lines: PageLine[]): PiecePlan[] => {
  let order = 0;
  return lines.flatMap((line, lineIndex) => {
    const cuts = cutAtWords(line).map((cut) => ({ ...cut, extra: false }));
    const extra = EXTRA_AFTER.get(lineIndex);
    if (extra) {
      cuts.push({ extra: true, width: extra, x: line.width + EXTRA_GAP });
    }
    return cuts.map((cut, j) => {
      const piece = {
        ...cut,
        id: `${line.id}-${j}`,
        index: j,
        line,
        lineIndex,
        order,
      };
      order += 1;
      return piece;
    });
  });
};

/** The square's top for a bar of `height` centred on `middle`. */
const squareTop = (middle: number) => middle - BOX / 2;

/** A piece as a bar over its words, `height` tall, on its line's middle. */
export const onLine = (piece: PiecePlan, height: number): Target => ({
  opacity: 1,
  scaleX: piece.width / BOX,
  scaleY: height / BOX,
  x: piece.line.x + piece.x,
  y: squareTop(piece.line.y + piece.line.height / 2),
});

/** A draft bar's height on a line; a chart's bar stands its full height. */
export const barHeight = (line: PageLine) =>
  line.kind === "chart"
    ? line.height
    : Math.max(3, line.height * BAR_SHARE_OF_LINE);

/** A piece as a square at the start of its words. */
const atPlace = (piece: PiecePlan): Target => ({
  opacity: 1,
  scaleX: 1,
  scaleY: 1,
  x: piece.line.x + piece.x,
  y: squareTop(piece.line.y + piece.line.height / 2),
});

/** Before it is written: at its place, unseen. It appears; it doesn't travel. */
export const startOf = (piece: PiecePlan): Target => ({
  ...atPlace(piece),
  opacity: 0,
});

/** A repeatable 0–1 value for `n`: the same page writes the same way. */
const noise = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43_758.5453;
  return x - Math.floor(x);
};

/**
 * When a piece is written, within `span` seconds. A page isn't written in
 * a sweep: roughly top to bottom, but each line starts at an uneven time,
 * its words come in a quick run at an uneven pace, and now and then a
 * piece is added later, on a second pass.
 */
export const writtenAt = (
  piece: PiecePlan,
  lineCount: number,
  span: number
): number => {
  const k = piece.lineIndex;
  const roughly = (k / Math.max(1, lineCount)) * span * 0.45;
  const lineStart = roughly + noise(k * 3.1 + 0.7) * span * 0.45;
  const word = piece.index * (0.04 + noise(piece.order) * 0.1);
  const later = noise(piece.order + 9.3) > 0.9 ? span * 0.35 : 0;
  return Math.min(span, lineStart + word + later);
};

/** When a piece stretches into its bar: unevenly, within `span` seconds. */
export const stretchedAt = (piece: PiecePlan, span: number): number =>
  noise(piece.order * 1.7 + 4.2) * span;

export const targetAt = (piece: PiecePlan, step: number): Target => {
  if (step === STEP.collect) {
    return atPlace(piece);
  }
  const bar = onLine(piece, barHeight(piece.line));
  if (piece.extra && step >= STEP.screen) {
    return { ...bar, opacity: 0, y: bar.y + DROP };
  }
  return bar;
};
