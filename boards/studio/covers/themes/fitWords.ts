/**
 * Setting a headline as large as a space allows: which words go on which
 * line, and at what size. Pure, and given the measuring, so the page (which
 * measures in the real font) and a test agree on everything else.
 */

/** A face as a theme sets it. */
export interface ThemeFace {
  /** A font ref (config/fontRef.ts), or null for the board's own face. */
  ref: string | null;
  /** In em. */
  tracking: number;
  weight: number;
}

/** How wide one line is at a size of 1. */
export type Measure = (line: string, face: ThemeFace) => number;

export interface FitAsk {
  face: ThemeFace;
  height: number;
  /** Line height, as a multiple of the size. */
  leading: number;
  measure: Measure;
  /** No larger than this, however short the words. */
  most?: number;
  text: string;
  width: number;
}

export interface Fitted {
  lines: string[];
  size: number;
}

const SPACE = /\s+/;

/** Room for kerning and rounding, so a line set to fill a box never wraps. */
const SLACK = 0.97;

const wordsOf = (text: string): string[] => text.split(SPACE).filter(Boolean);

/** The words over this many lines, with the widest line as short as it can be. */
export const breakInto = (
  text: string,
  count: number,
  widthOf: (line: string) => number
): string[] => {
  const words = wordsOf(text);
  const most = Math.min(count, words.length);
  const line = (from: number, to: number) => words.slice(from, to).join(" ");
  // best[l][i]: the first i words on l lines, and where the last one starts.
  const best: { at: number; wide: number }[][] = [
    words.map(() => ({ at: 0, wide: Number.POSITIVE_INFINITY })),
  ];
  best[0]?.unshift({ at: 0, wide: 0 });
  for (let l = 1; l <= most; l += 1) {
    const row = [{ at: 0, wide: Number.POSITIVE_INFINITY }];
    for (let i = 1; i <= words.length; i += 1) {
      let pick = { at: 0, wide: Number.POSITIVE_INFINITY };
      for (let at = l - 1; at < i; at += 1) {
        const before = best[l - 1]?.[at]?.wide ?? Number.POSITIVE_INFINITY;
        const wide = Math.max(before, widthOf(line(at, i)));
        if (wide < pick.wide) {
          pick = { at, wide };
        }
      }
      row.push(pick);
    }
    best.push(row);
  }
  const lines: string[] = [];
  let end = words.length;
  for (let l = most; l > 0 && end > 0; l -= 1) {
    const at = best[l]?.[end]?.at ?? 0;
    lines.unshift(line(at, end));
    end = at;
  }
  return lines;
};

/** The largest size these lines can be in a space. */
const sizeFor = (lines: string[], ask: FitAsk): number => {
  const wide = Math.max(
    0.01,
    ...lines.map((line) => ask.measure(line, ask.face))
  );
  return Math.min(
    (ask.width * SLACK) / wide,
    ask.height / Math.max(1, lines.length * ask.leading),
    ask.most ?? Number.POSITIVE_INFINITY
  );
};

/** The words broken where they can be set largest in the space. */
export const fitWords = (ask: FitAsk): Fitted => {
  const widthOf = (line: string) => ask.measure(line, ask.face);
  let best: Fitted = { lines: [ask.text], size: 0 };
  for (let n = 1; n <= wordsOf(ask.text).length; n += 1) {
    const lines = breakInto(ask.text, n, widthOf);
    const size = sizeFor(lines, ask);
    // The fewer lines, when one more gains next to nothing.
    if (size > best.size * 1.02) {
      best = { lines, size };
    }
  }
  return { ...best, size: Math.floor(best.size) };
};

/** One size for words already broken into lines. */
export const fitLines = (
  lines: string[],
  ask: Omit<FitAsk, "text">
): number => Math.floor(sizeFor(lines, { ...ask, text: "" }));
