import type { PageLine } from "./processLines";

/**
 * Where every piece of the sign-in animation is at each step, worked out
 * once from the measured page. Pure geometry, no React: the component only
 * hands these targets to motion.
 *
 * A piece is one square, BOX on a side, and spans real words of a line of
 * the page. It moves and scales by transform only (cheap to animate): at
 * scale 1 it is a box in the opening stack, turning freely and staying
 * square; stretched, once it has stopped turning, it covers its words.
 */

/** The steps, in order. */
export const STEP = { assemble: 1, collect: 0, export: 3, screen: 2 } as const;

/** Portrait, near the page's own shape, so the page fills the panel. */
export const VIEW = { height: 660, width: 560 } as const;
/** The printed sheet: A4, 1 : √2, in the middle of the scene. */
export const SHEET = { height: 610, width: 431, x: 64.5, y: 25 } as const;

/** The side of a box in the opening stack, and of every piece's square. */
export const BOX = 24;
const BOX_GAP = 5;
/** A drafted row's height. */
const BAR_HEIGHT = 5;
/** A piece on the page, as a share of its line's height. */
const BAR_SHARE_OF_LINE = 0.28;
/** How much wider than tall the stack is. */
const STACK_ASPECT = 1.6;
/** Roughly how long a piece is, in drawing units, before it is split. */
const PIECE_LENGTH = 85;
const MAX_PIECES_PER_ROW = 4;
const WORD_GAP = 4;

export interface RowPlan {
  accent: boolean;
  id: string;
  /** Kept rows are lines of the page; the rest are screened out. */
  line: PageLine | null;
  width: number;
  x: number;
}

export interface PiecePlan {
  id: string;
  /** Its place in reading order, across every row. */
  order: number;
  r: number;
  row: RowPlan;
  width: number;
  /** Its left edge within its row. */
  x: number;
}

export interface Target {
  opacity: number;
  rotate: number;
  scaleX: number;
  scaleY: number;
  x: number;
  y: number;
}

/**
 * Extra rows, drafted to be screened out: after which kept line each goes,
 * and its width as a share of the text block's.
 */
const EXTRA_ROW_WIDTH_AFTER = new Map([
  [3, 0.62],
  [8, 0.84],
  [13, 0.48],
  [19, 0.7],
]);

const noise = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43_758.5453;
  return x - Math.floor(x);
};

export const planRows = (lines: PageLine[]): RowPlan[] => {
  const textX = Math.min(...lines.map((l) => l.x));
  const textWidth = Math.max(...lines.map((l) => l.x + l.width)) - textX;
  return lines.flatMap((line, i): RowPlan[] => {
    const kept: RowPlan = {
      accent: line.accent,
      id: line.id,
      line,
      width: line.width,
      x: line.x,
    };
    const share = EXTRA_ROW_WIDTH_AFTER.get(i);
    return share
      ? [
          kept,
          {
            accent: false,
            id: `extra-${i}`,
            line: null,
            width: textWidth * share,
            x: textX,
          },
        ]
      : [kept];
  });
};

const piecesFor = (width: number) =>
  Math.min(MAX_PIECES_PER_ROW, Math.max(1, Math.round(width / PIECE_LENGTH)));

/**
 * A line cut into one to four pieces at word breaks, each spanning whole
 * words, so a piece ends where a word does.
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

/** An extra row, which has no words: cut into lengths that look like some. */
const cutLoosely = (row: RowPlan, r: number) => {
  const count = piecesFor(row.width);
  const weights = Array.from(
    { length: count },
    (_, j) => 0.6 + noise(r * 7.1 + j * 1.7)
  );
  const total = weights.reduce((sum, w) => sum + w, 0);
  const room = row.width - (count - 1) * WORD_GAP;
  let x = 0;
  return weights.map((w) => {
    const width = (room * w) / total;
    const piece = { width, x };
    x += width + WORD_GAP;
    return piece;
  });
};

export const planPieces = (rows: RowPlan[]): PiecePlan[] => {
  let order = 0;
  return rows.flatMap((row, r) =>
    (row.line ? cutAtWords(row.line) : cutLoosely(row, r)).map((cut, j) => {
      const piece = { id: `${row.id}-${j}`, order, r, row, ...cut };
      order += 1;
      return piece;
    })
  );
};

/** The drafted rows, evenly down the middle of the scene. */
export const draftY = (r: number, count: number) => {
  const gap = Math.min(22, (VIEW.height - 80) / count);
  return (VIEW.height - (count - 1) * gap) / 2 + r * gap;
};

/** The middle of drafted row `r`, where its check sits. */
export const draftMiddle = (r: number, count: number) =>
  draftY(r, count) + BAR_HEIGHT / 2;

/** A piece stretched from its square into a bar `width` by `height`. */
const asBar = (width: number, height: number) => ({
  scaleX: width / BOX,
  scaleY: height / BOX,
});

/**
 * The square's top for a bar of `height` whose top is at `top`. The square
 * scales about its left middle, so its top moves as its height changes.
 */
const barTop = (top: number, height: number) => top - (BOX - height) / 2;

/** Box `i` of `count` in the collected stack: one centred grid. */
const stackSpot = (i: number, count: number) => {
  const columns = Math.ceil(Math.sqrt(count * STACK_ASPECT));
  const rows = Math.ceil(count / columns);
  const step = BOX + BOX_GAP;
  return {
    x: (VIEW.width - (columns * step - BOX_GAP)) / 2 + (i % columns) * step,
    y:
      (VIEW.height - (rows * step - BOX_GAP)) / 2 +
      Math.floor(i / columns) * step,
  };
};

/**
 * Where a box waits before it is collected: on a ring round the stack,
 * inside the scene, turned at random. They come in, in turn, round the ring.
 */
export const startOf = (piece: PiecePlan, count: number): Target => {
  const angle = (piece.order / count) * Math.PI * 2 + noise(piece.order) * 0.9;
  const reach = 0.7 + noise(piece.order + 0.3) * 0.3;
  return {
    opacity: 0,
    rotate: Math.round(noise(piece.order + 0.6) * 120 - 60),
    scaleX: 1,
    scaleY: 1,
    x:
      VIEW.width / 2 +
      Math.cos(angle) * (VIEW.width / 2 - BOX) * reach -
      BOX / 2,
    y:
      VIEW.height / 2 +
      Math.sin(angle) * (VIEW.height / 2 - BOX) * reach -
      BOX / 2,
  };
};

const onPage = (piece: PiecePlan, line: PageLine): Target => {
  const height = Math.max(4, line.height * BAR_SHARE_OF_LINE);
  return {
    opacity: 1,
    rotate: 0,
    ...asBar(piece.width, height),
    x: line.x + piece.x,
    y: barTop(line.y + (line.height - height) / 2, height),
  };
};

export const targetAt = (
  piece: PiecePlan,
  count: number,
  rowCount: number,
  step: number
): Target => {
  const { row } = piece;
  if (step === STEP.collect) {
    return {
      opacity: 1,
      rotate: 0,
      scaleX: 1,
      scaleY: 1,
      ...stackSpot(piece.order, count),
    };
  }
  if (step === STEP.export && row.line) {
    return onPage(piece, row.line);
  }
  const screenedOut = step >= STEP.screen && !row.line;
  let opacity = 1;
  if (screenedOut) {
    opacity = step === STEP.export ? 0 : 0.2;
  }
  return {
    opacity,
    rotate: 0,
    ...asBar(piece.width, BAR_HEIGHT),
    x: row.x + piece.x - (screenedOut ? 16 : 0),
    y: barTop(draftY(piece.r, rowCount), BAR_HEIGHT),
  };
};

/** The order of each row's last piece, so its check can follow it. */
export const lastPieceOrder = (pieces: PiecePlan[]): Map<number, number> =>
  new Map(pieces.map((p) => [p.r, p.order]));
