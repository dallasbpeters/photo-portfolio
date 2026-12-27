/**
 * Sets words in lines for the audience videos. Every line is broken here, not
 * by the browser, so a line never ends in one lonely word and a video looks
 * the same in the player and in the render.
 */

/**
 * Letter widths of the two faces, in thousandths of the type size: Literata
 * at weight 600 and optical size 16 (HEAD_CUT), and Geist at weight 400.
 */
const HEAD: Record<string, number> = {
  " ": 200, "!": 331, "\"": 417, "#": 681, $: 582, "%": 882, "&": 825,
  "'": 248, "(": 348, ")": 348, "*": 450, "+": 582, ",": 326, "-": 345,
  ".": 330, "/": 461, "0": 602, "1": 412, "2": 527, "3": 552, "4": 582,
  "5": 529, "6": 566, "7": 528, "8": 574, "9": 556, ":": 330, ";": 327,
  "<": 582, "=": 582, ">": 582, "?": 550, "@": 905, A: 744, B: 678, C: 705,
  D: 773, E: 651, F: 627, G: 761, H: 840, I: 413, J: 568, K: 772, L: 642,
  M: 993, N: 833, O: 770, P: 633, Q: 776, R: 736, S: 607, T: 740, U: 794,
  V: 748, W: 1098, X: 736, Y: 731, Z: 673, "[": 345, "\\": 463, "]": 345,
  "^": 582, _: 470, "`": 500, a: 562, b: 632, c: 525, d: 640, e: 546, f: 410,
  g: 586, h: 677, i: 351, j: 326, k: 645, l: 350, m: 985, n: 680, o: 609,
  p: 643, q: 625, r: 514, s: 479, t: 423, u: 659, v: 608, w: 882, x: 588,
  y: 595, z: 514, "{": 371, "|": 428, "}": 371, "~": 582, "’": 315, "‘": 315,
  "“": 529, "”": 528, "–": 500, "—": 1000, "…": 907, "é": 546,
};
const BODY: Record<string, number> = {
  " ": 250, "!": 213, "\"": 346, "#": 478, $: 629, "%": 802, "&": 620,
  "'": 178, "(": 274, ")": 274, "*": 430, "+": 558, ",": 201, "-": 419,
  ".": 201, "/": 480, "0": 663, "1": 384, "2": 619, "3": 613, "4": 615,
  "5": 626, "6": 593, "7": 524, "8": 604, "9": 593, ":": 297, ";": 297,
  "<": 544, "=": 540, ">": 544, "?": 559, "@": 906, A: 668, B: 680, C: 703,
  D: 694, E: 603, F: 590, G: 700, H: 713, I: 270, J: 597, K: 640, L: 580,
  M: 877, N: 743, O: 739, P: 650, Q: 733, R: 672, S: 640, T: 552, U: 689,
  V: 667, W: 945, X: 606, Y: 576, Z: 544, "[": 347, "\\": 455, "]": 347,
  "^": 426, _: 557, "`": 248, a: 551, b: 595, c: 546, d: 595, e: 561, f: 395,
  g: 594, h: 581, i: 244, j: 260, k: 590, l: 267, m: 877, n: 581, o: 573,
  p: 595, q: 595, r: 379, s: 520, t: 392, u: 575, v: 536, w: 819, x: 585,
  y: 537, z: 537, "{": 389, "|": 264, "}": 389, "~": 523, "’": 203, "‘": 203,
  "“": 368, "”": 368, "–": 591, "—": 907, "…": 571, "é": 561,
};
/** The cut of Literata the site's cards use: sturdier than its display cut. */
export const HEAD_CUT = '"opsz" 16';

const WIDTHS = { body: BODY, head: HEAD };
const UNKNOWN = 700;
const SPACES = /\s+/;

export type Face = keyof typeof WIDTHS;

export const textWidth = (text: string, face: Face, size: number): number => {
  let sum = 0;
  for (const letter of text) {
    sum += WIDTHS[face][letter] ?? UNKNOWN;
  }
  return (sum * size) / 1000;
};

/** How many lines the words need when each is filled as far as it goes. */
const linesNeeded = (
  words: string[],
  face: Face,
  size: number,
  max: number
): number => {
  let count = 0;
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, face, size) <= max) {
      line = next;
    } else {
      count += 1;
      line = word;
    }
  }
  return count;
};

/** What one word alone on a line costs, next to a ragged edge. */
const LONELY = { any: 0.25, last: 4 };

interface Setting {
  cost: number;
  lines: string[];
}

/**
 * The words in lines of even length: no more lines than they need, and no
 * word alone on the last line unless there is no other way to set them.
 */
export const setLines = (
  text: string,
  face: Face,
  size: number,
  max: number
): string[] => {
  const words = text.trim().split(SPACES).filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  const count = linesNeeded(words, face, size, max);
  const even = textWidth(words.join(" "), face, size) / count;

  /** The best way to set the words from `from` on in `left` lines. */
  const place = (from: number, left: number): Setting => {
    const least = left === 1 ? words.length : from + 1;
    const most = words.length - left + 1;
    let best: Setting = { cost: Number.POSITIVE_INFINITY, lines: [] };
    for (let to = least; to <= most; to += 1) {
      const line = words.slice(from, to).join(" ");
      const width = textWidth(line, face, size);
      const over = width > max && to > from + 1 ? 100 : 0;
      const lonely = count > 1 && to === from + 1;
      // A long word can hold the last line by itself. A short one can't.
      const alone = left === 1 && width < even * 0.6 ? LONELY.last : LONELY.any;
      const rest = left === 1 ? { cost: 0, lines: [] } : place(to, left - 1);
      const ragged = ((width - even) / even) ** 2;
      const cost = ragged + over + (lonely ? alone : 0) + rest.cost;
      if (cost < best.cost) {
        best = { cost, lines: [line, ...rest.lines] };
      }
    }
    return best;
  };
  return place(0, count).lines;
};

const hasLoneWord = (lines: string[]) =>
  lines.length > 1 && lines.some((line) => !SPACES.test(line));

/**
 * The largest size, from `size` down, at which the words fit in `most` lines.
 * It goes a little smaller still when that keeps a word from standing alone.
 */
export const fitSize = (
  text: string,
  face: Face,
  size: number,
  max: number,
  most: number
): number => {
  const linesAt = (at: number) => setLines(text, face, at, max);
  let fitted = size;
  while (fitted > size / 2 && linesAt(fitted).length > most) {
    fitted -= 2;
  }
  for (let next = fitted; next >= fitted * 0.8; next -= 2) {
    if (!hasLoneWord(linesAt(next))) {
      return next;
    }
  }
  return fitted;
};
