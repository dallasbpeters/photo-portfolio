/**
 * Rich text for board text layers, kept in the same plain string a layer has
 * always held, so every store, API and sanitizer keeps working and a plain
 * line stays exactly what it was.
 *
 * The marks are a small Markdown:
 *   **bold**   *italic*   ***both***   [words](https://link)
 * and a line is a list item when it starts with "• " (a bullet) or "1. "
 * (a number). Bullets are stored as the bullet itself, not "- ", so text that
 * happens to start with a dash is never turned into a list.
 *
 * Read by the layer on the board (RichWords), the editor (TipTap, both
 * ways), the PNG and PDF exports (drawn run by run), and anything that only
 * wants the words (plainOf).
 */

export interface Run {
  bold: boolean;
  href: string | null;
  italic: boolean;
  text: string;
}

export type BlockKind = "bullet" | "number" | "paragraph";

export interface Block {
  kind: BlockKind;
  /** A numbered item's number. */
  number: number;
  runs: Run[];
}

const BULLET = /^•\s+/;
const NUMBER = /^(\d{1,3})\.\s+/;
/**
 * A link, then the three emphases, longest marker first. Emphasis needs a
 * word character against each marker, so "2 * 3 * 4" stays arithmetic.
 */
const INLINE =
  /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*\*(\S(?:[^*\n]*?\S)?)\*\*\*|\*\*(\S(?:[^*\n]*?\S)?)\*\*|\*(\S(?:[^*\n]*?\S)?)\*/g;
const MARKED = /\*\S|\S\*|\[[^\]\n]+\]\([^)\s]+\)|^•\s|^\d{1,3}\.\s/m;
const SAFE_HREF = /^(https?:|mailto:|tel:)/i;
const LEADING_SPACE = /^\s*/;
const TRAILING_SPACE = /\s*$/;

const run = (text: string, more: Partial<Run> = {}): Run => ({
  bold: false,
  href: null,
  italic: false,
  text,
  ...more,
});

/** The runs of one line: its words, each with its emphasis. */
export const runsOf = (line: string): Run[] => {
  const runs: Run[] = [];
  let at = 0;
  for (const m of line.matchAll(INLINE)) {
    const index = m.index ?? 0;
    if (index > at) {
      runs.push(run(line.slice(at, index)));
    }
    const [, label, href, both, bold, italic] = m;
    if (label !== undefined) {
      runs.push(run(label, { href: SAFE_HREF.test(href ?? "") ? href : null }));
    } else if (both !== undefined) {
      runs.push(run(both, { bold: true, italic: true }));
    } else if (bold === undefined) {
      runs.push(run(italic ?? "", { italic: true }));
    } else {
      runs.push(run(bold, { bold: true }));
    }
    at = index + m[0].length;
  }
  if (at < line.length || runs.length === 0) {
    runs.push(run(line.slice(at)));
  }
  return runs;
};

/** The text as blocks, a line each: paragraphs and list items. */
export const blocksOf = (text: string): Block[] =>
  text.split("\n").map((line) => {
    const bullet = line.match(BULLET);
    if (bullet) {
      return {
        kind: "bullet",
        number: 0,
        runs: runsOf(line.slice(bullet[0].length)),
      };
    }
    const numbered = line.match(NUMBER);
    if (numbered) {
      return {
        kind: "number",
        number: Number(numbered[1]),
        runs: runsOf(line.slice(numbered[0].length)),
      };
    }
    return { kind: "paragraph", number: 0, runs: runsOf(line) };
  });

/** True when the text uses any mark at all: plain text needs none of this. */
export const isRich = (text: string | null | undefined): boolean =>
  Boolean(text && MARKED.test(text));

/** A list item's marker as it is shown: the bullet, or the number. */
export const markerOf = (block: Block): string => {
  if (block.kind === "bullet") {
    return "•";
  }
  return block.kind === "number" ? `${block.number}.` : "";
};

/** The words as they read, marks gone, list markers kept as shown. */
export const plainOf = (text: string): string =>
  blocksOf(text)
    .map((b) => {
      const words = b.runs.map((r) => r.text).join("");
      const marker = markerOf(b);
      return marker ? `${marker} ${words}` : words;
    })
    .join("\n");

/** One run written back as marked text. */
export const markRun = (r: Run): string => {
  if (!r.text) {
    return "";
  }
  // Spaces stay outside the markers: "** bold**" would not read back.
  const lead = r.text.match(LEADING_SPACE)?.[0] ?? "";
  const tail = r.text.slice(lead.length).match(TRAILING_SPACE)?.[0] ?? "";
  const core = r.text.slice(lead.length, r.text.length - tail.length);
  if (!core) {
    return r.text;
  }
  let out = core;
  if (r.bold && r.italic) {
    out = `***${core}***`;
  } else if (r.bold) {
    out = `**${core}**`;
  } else if (r.italic) {
    out = `*${core}*`;
  }
  if (r.href) {
    out = `[${out}](${r.href})`;
  }
  return `${lead}${out}${tail}`;
};

/** Blocks written back as the stored string. */
export const textOf = (blocks: Block[]): string =>
  blocks
    .map((b) => {
      const words = b.runs.map(markRun).join("");
      const marker = markerOf(b);
      return marker ? `${marker} ${words}` : words;
    })
    .join("\n");
