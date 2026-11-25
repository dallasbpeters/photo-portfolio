/**
 * The words the process sequence tells its story with, and the timeline
 * that fits them. Everything here comes from the component's props, so the
 * text can change without touching the animation.
 */

export interface ProcessStat {
  label: string;
  value: string;
}

/**
 * What the assistant says at each beat, along the bottom of the grid.
 * `{count}` in a line becomes the number of words collected.
 */
export interface ProcessStatus {
  assemble: string;
  check: string;
  collect: string;
  edit: string;
  ready: string;
}

export interface ProcessText {
  /** The paragraph the collected words become. */
  body: string;
  /** Words that are collected, then struck out. */
  cuts: string[];
  /** The dateline. Defaults to today. */
  date?: string;
  headline: string;
  /** Words in the body to highlight, matched without their punctuation. */
  highlights: string[];
  /** The small line above the rule, left of the date. */
  kicker: string;
  stats: ProcessStat[];
  status: ProcessStatus;
}

export const PROCESS_TEXT: ProcessText = {
  body:
    "Import your search, screen every record and read the full text in one " +
    "place. Pretext drafts each section with you, and every sentence links " +
    "back to the paper it came from.",
  cuts: ["maybe", "roughly", "obviously", "very", "some", "basically"],
  headline: "From search results to a manuscript you can trace",
  highlights: ["screen", "drafts", "links"],
  kicker: "Your workspace",
  stats: [
    { label: "Stages", value: "6" },
    { label: "Screened", value: "1,284" },
    { label: "Included", value: "62" },
    { label: "Cited", value: "100%" },
  ],
  status: {
    assemble: "Assembling the paragraph",
    check: "Checking each claim against its paper",
    collect: "Reading {count} sources",
    edit: "Cutting hedges, flagging claims",
    ready: "Ready · every sentence cited",
  },
};

export type Kind = "cut" | "keep" | "mark";

export interface Source {
  kind: Kind;
  text: string;
}

const BARE = /[^\p{L}\p{N}]/gu;
const SPACE = /\s+/;
const bare = (word: string) => word.replace(BARE, "").toLowerCase();

/** The body's words, each kept or highlighted, then the cuts. */
export const sourcesOf = (text: ProcessText) => {
  const wanted = new Set(text.highlights.map(bare));
  const paragraph: Source[] = text.body
    .split(SPACE)
    .filter(Boolean)
    .map((word) => {
      const key = bare(word);
      if (wanted.has(key)) {
        wanted.delete(key);
        return { kind: "mark", text: word };
      }
      return { kind: "keep", text: word };
    });
  const cuts: Source[] = text.cuts.map((word) => ({ kind: "cut", text: word }));
  // Cuts and highlights take turns, spread evenly through the edit beat.
  const marks = paragraph.flatMap((w, i) => (w.kind === "mark" ? [i] : []));
  const cutAt = cuts.map((_, i) => paragraph.length + i);
  const spread = (list: number[]) =>
    list.map((i, k) => ({ at: (k + 0.5) / list.length, i }));
  const edits = [...spread(cutAt), ...spread(marks)]
    .sort((a, b) => a.at - b.at)
    .map(({ i }) => i);
  return { edits, paragraph, sources: [...paragraph, ...cuts] };
};

/** The timeline, in seconds, fitted to how many words there are. */
export const timelineOf = (words: number, kept: number, edits: number) => {
  const inEach = Math.min(0.16, 6 / Math.max(words, 1));
  const edit = 0.5 + words * inEach + 0.9;
  const editEach = 0.4;
  const move = edit + Math.max(edits, 1) * editEach + 0.6;
  const moveEach = Math.min(0.03, 1 / Math.max(kept, 1));
  const scan = move + kept * moveEach + 1.4;
  const check = scan + 1.8;
  const ship = check + 0.8;
  return {
    /** [from, to] for each status line, in the order of ProcessStatus. */
    beats: [
      [0.3, edit],
      [edit, move],
      [move, scan - 0.2],
      [scan - 0.2, ship - 0.2],
      [ship - 0.2, ship + 6.6],
    ] as [number, number][],
    /** Where each held step freezes: collect, edit, assemble, ship. */
    hold: [edit - 0.4, move - 0.2, scan + 0.8, ship + 5.2],
    T: {
      check,
      edit,
      editEach,
      in: 0.5,
      inEach,
      letter: 0.03,
      move,
      moveEach,
      scan,
      ship,
    },
  };
};

/** A repeatable 0–1 value for a seed. */
export const noise = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43_758.5453;
  return x - Math.floor(x);
};
