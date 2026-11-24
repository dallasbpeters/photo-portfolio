import type { PageLine } from "./processLines";

/**
 * Where every piece of the sign-in animation is at each step, worked out
 * once from the measured page. Pure geometry, no React: the component only
 * hands these targets to motion.
 *
 * A piece is one square, BOX on a side. In the stack it is a box; then it
 * stretches into a bar lying exactly over real words of a line of the page,
 * where it stays until it becomes those words. A few extra pieces overhang
 * the ends of lines: the screen drops them.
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

/** The side of a box in the stack, and of every piece's square. */
export const BOX = 22;
const BOX_GAP = 5;
/** A bar's height while it is a draft of its line, as a share of the line. */
const BAR_SHARE_OF_LINE = 0.32;
/** How much wider than tall the stack is. */
const STACK_ASPECT = 1.4;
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
      const piece = { ...cut, id: `${line.id}-${j}`, line, lineIndex, order };
      order += 1;
      return piece;
    });
  });
};

/** The stack's columns for `count` boxes. */
export const stackColumns = (count: number) =>
  Math.ceil(Math.sqrt(count * STACK_ASPECT));

/** Box `i` of `count` in the stack: one grid, centred on the page. */
const stackSpot = (i: number, count: number) => {
  const columns = stackColumns(count);
  const rows = Math.ceil(count / columns);
  const step = BOX + BOX_GAP;
  return {
    x: SHEET_MIDDLE.x - (columns * step - BOX_GAP) / 2 + (i % columns) * step,
    y:
      SHEET_MIDDLE.y -
      (rows * step - BOX_GAP) / 2 +
      Math.floor(i / columns) * step,
  };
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

/** A draft bar's height on a line. */
export const barHeight = (line: PageLine) =>
  Math.max(3, line.height * BAR_SHARE_OF_LINE);

/** Where a box waits before it drops into the stack: just above its place. */
export const startOf = (piece: PiecePlan, count: number): Target => {
  const spot = stackSpot(piece.order, count);
  return { opacity: 0, scaleX: 1, scaleY: 1, x: spot.x, y: spot.y - 14 };
};

export const targetAt = (
  piece: PiecePlan,
  count: number,
  step: number
): Target => {
  if (step === STEP.collect) {
    return {
      opacity: 1,
      scaleX: 1,
      scaleY: 1,
      ...stackSpot(piece.order, count),
    };
  }
  const bar = onLine(piece, barHeight(piece.line));
  if (piece.extra && step >= STEP.screen) {
    return { ...bar, opacity: 0, y: bar.y + DROP };
  }
  return bar;
};
