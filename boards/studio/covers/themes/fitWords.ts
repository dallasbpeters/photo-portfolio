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

/** Below this share of the widest line, a word alone on a line looks lost. */
const LONE = 0.7;
/** And so does any line this short, however many words it has. */
const SHORT = 0.4;
/** What one such line costs, as a share of the size: smaller words first. */
const STRAY = 0.72;
/** How much wider than it has to be a line may get, to spread the words. */
const WIDER = [1, 1.15, 1.35];

const isStray = (words: number, wide: number, widest: number): boolean =>
  wide < widest * (words === 1 ? LONE : SHORT);

interface Break {
  at: number;
  cost: number;
}

const NEVER = Number.POSITIVE_INFINITY;

/** The words over exactly this many lines, none wider than `limit`, as even as they go. */
const spread = (
  words: number,
  count: number,
  limit: number,
  wideOf: (from: number, to: number) => number
): number[] | null => {
  const cost = (from: number, to: number): number => {
    const wide = wideOf(from, to);
    if (wide > limit * 1.0001) {
      return NEVER;
    }
    const gap = 1 - wide / limit;
    return gap * gap + (isStray(to - from, wide, limit) ? 1 : 0);
  };
  // best[l][i]: the first i words on l lines, and where the last one starts.
  const best: Break[][] = [
    Array.from({ length: words + 1 }, (_, i) => ({
      at: 0,
      cost: i === 0 ? 0 : NEVER,
    })),
  ];
  for (let l = 1; l <= count; l += 1) {
    const row: Break[] = [{ at: 0, cost: NEVER }];
    for (let i = 1; i <= words; i += 1) {
      let pick: Break = { at: 0, cost: NEVER };
      for (let at = l - 1; at < i; at += 1) {
        const sum = (best[l - 1]?.[at]?.cost ?? NEVER) + cost(at, i);
        if (sum < pick.cost) {
          pick = { at, cost: sum };
        }
      }
      row.push(pick);
    }
    best.push(row);
  }
  if ((best[count]?.[words]?.cost ?? NEVER) === NEVER) {
    return null;
  }
  const ends = [words];
  let end = words;
  for (let l = count; l > 1; l -= 1) {
    end = best[l]?.[end]?.at ?? 0;
    ends.unshift(end);
  }
  return ends;
};

/** The narrowest the widest of this many lines can be. */
const narrowest = (
  words: number,
  count: number,
  wideOf: (from: number, to: number) => number
): number => {
  let row = Array.from({ length: words + 1 }, (_, i) => (i === 0 ? 0 : NEVER));
  for (let l = 1; l <= count; l += 1) {
    const before = row;
    row = before.map((_, i) => {
      let least = NEVER;
      for (let at = l - 1; at < i; at += 1) {
        least = Math.min(least, Math.max(before[at] ?? NEVER, wideOf(at, i)));
      }
      return least;
    });
  }
  return row[words] ?? NEVER;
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

/**
 * The words broken where they can be set largest in the space, unless that
 * leaves a short word on a line of its own: then they are spread more evenly
 * and set a little smaller.
 */
export const fitWords = (ask: FitAsk): Fitted => {
  const words = wordsOf(ask.text);
  const known = new Map<string, number>();
  const wideOf = (from: number, to: number): number => {
    const line = words.slice(from, to).join(" ");
    const wide = known.get(line) ?? ask.measure(line, ask.face);
    known.set(line, wide);
    return wide;
  };
  let best = { lines: [ask.text], score: 0, size: 0 };
  for (let n = 1; n <= words.length; n += 1) {
    // More lines only get smaller from here on.
    if (ask.height / (n * ask.leading) < best.score) {
      break;
    }
    const least = narrowest(words.length, n, wideOf);
    for (const wider of WIDER) {
      const ends = spread(words.length, n, least * wider, wideOf);
      if (!ends) {
        continue;
      }
      const starts = [0, ...ends.slice(0, -1)];
      const lines = ends.map((end, i) => words.slice(starts[i], end).join(" "));
      const wides = ends.map((end, i) => wideOf(starts[i] ?? 0, end));
      const widest = Math.max(...wides);
      const strays = wides.filter((wide, i) =>
        isStray((ends[i] ?? 0) - (starts[i] ?? 0), wide, widest)
      ).length;
      const size = sizeFor(lines, ask);
      const score = size * STRAY ** strays;
      // The fewer lines, when one more gains next to nothing.
      if (score > best.score * 1.02) {
        best = { lines, score, size };
      }
    }
  }
  return { lines: best.lines, size: Math.floor(best.size) };
};
