import type { CoverWords } from "./themeSheet";

/**
 * A cover written in one box: what the picture shows, then @headline, @body
 * and @label, each with the words that follow it. All of it is optional.
 */

export type WordSlot = keyof CoverWords;

export const SLOTS: readonly { id: WordSlot; note: string }[] = [
  { id: "headline", note: "The large words" },
  { id: "body", note: "A sentence or two" },
  { id: "label", note: "A topic, in small type" },
];

/** Other names people reach for. */
const ALSO: Record<string, WordSlot> = {
  body: "body",
  headline: "headline",
  label: "label",
  text: "body",
  title: "headline",
};

/** Not one that names a picture: those have an em space before the @. */
const MARK = /(^|[^\S\u2003])@(headline|title|body|text|label)(?![\w-]):?/gi;
const SPACES = /\s+/g;
/** An @ still being typed, which is not yet one of the words. */
const STARTED = /(^|\s)@([a-z]*)$/i;

const tidy = (words: string): string => words.replace(SPACES, " ").trim();

export interface Written {
  /** What the picture shows: everything before the first slot. */
  picture: string;
  words: CoverWords;
}

interface Found {
  at: number;
  /** Where its words start. */
  from: number;
  slot: WordSlot;
}

const marksIn = (text: string): Found[] =>
  [...text.matchAll(MARK)].map((m) => ({
    at: m.index + (m[1]?.length ?? 0),
    from: m.index + m[0].length,
    slot: ALSO[(m[2] ?? "").toLowerCase()] ?? "headline",
  }));

const withoutStarted = (text: string): string => {
  const typed = STARTED.exec(text)?.[2]?.toLowerCase();
  return typed !== undefined &&
    Object.keys(ALSO).some((name) => name !== typed && name.startsWith(typed))
    ? text.replace(STARTED, "")
    : text;
};

export const writtenIn = (typed: string): Written => {
  const text = withoutStarted(typed);
  const marks = marksIn(text);
  const words: CoverWords = { body: "", headline: "", label: "" };
  for (const [i, { from, slot }] of marks.entries()) {
    const own = tidy(text.slice(from, marks[i + 1]?.at ?? text.length));
    // The same slot twice: both, in the order they were typed.
    words[slot] = tidy(`${words[slot]} ${own}`);
  }
  return { picture: text.slice(0, marks[0]?.at ?? text.length).trim(), words };
};

/** The same cover as text, to be changed and made again. */
export const writeOut = ({ picture, words }: Written): string =>
  [
    picture,
    ...SLOTS.filter(({ id }) => words[id]).map(
      ({ id }) => `@${id} ${words[id]}`
    ),
  ]
    .filter(Boolean)
    .join("\n");

/** Where the slots' names are in some words, to be shown as names. */
export const slotNamesIn = (text: string): { at: number; to: number }[] =>
  marksIn(text).map(({ at, from }) => ({ at, to: from }));

/** The slots an @ could be the start of, of those the theme has. */
export const slotsFor = (
  typed: string,
  has: readonly WordSlot[]
): typeof SLOTS =>
  SLOTS.filter(
    ({ id }) =>
      has.includes(id) &&
      Object.entries(ALSO).some(
        ([name, slot]) => slot === id && name.startsWith(typed)
      )
  );

/** Puts a slot's name in place of the @ and what was typed after it. */
export const putSlot = (
  text: string,
  from: number,
  caret: number,
  slot: WordSlot
): { caret: number; text: string } => {
  const mark = `@${slot} `;
  const after = text.slice(caret).trimStart();
  return {
    caret: from + mark.length,
    text: text.slice(0, from) + mark + after,
  };
};
