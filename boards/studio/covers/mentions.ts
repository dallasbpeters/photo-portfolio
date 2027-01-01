import type { CoverReference } from "../../../config/coverModels";
import { slotNamesIn } from "./themes/slotWords";

/**
 * A reference named in the words: "a robot solving the @Cube on a desk". In
 * the text it is an em space, which the picture is drawn over, then its name.
 */

const MARK = "\u2003@";

/** A reference with the name it has in the words. */
export type NamedReference = CoverReference & { name?: string };

const markOf = (name: string): string => `${MARK}${name}`;

const named = (references: readonly NamedReference[]) =>
  references
    .flatMap((r) => (r.name ? [{ name: r.name, url: r.url, use: r.use }] : []))
    // Longest first, so "@Cube" is not found inside "@Cube puzzle".
    .sort((a, b) => b.name.length - a.name.length);

export interface Piece {
  /** The picture's address, where this piece names one. */
  picture?: string;
  /** A part of the theme: "@headline". */
  slot?: true;
  text: string;
}

/** The words cut up, so each name can be drawn with its picture. */
export const piecesOf = (
  text: string,
  references: readonly NamedReference[]
): Piece[] => {
  for (const { name, url } of named(references)) {
    const at = text.indexOf(markOf(name));
    if (at >= 0) {
      const end = at + markOf(name).length;
      return [
        ...piecesOf(text.slice(0, at), references),
        { picture: url, text: text.slice(at, end) },
        ...piecesOf(text.slice(end), references),
      ];
    }
  }
  const [slot] = slotNamesIn(text);
  if (slot) {
    const { at, to } = slot;
    return [
      ...(at > 0 ? [{ text: text.slice(0, at) }] : []),
      { slot: true, text: text.slice(at, to) },
      // Cut after the name, and a name needs a space or the start before it.
      ...piecesOf(text.slice(to), references),
    ];
  }
  return text ? [{ text }] : [];
};

export const isNamedIn = (text: string, { name }: NamedReference): boolean =>
  Boolean(name) && text.includes(markOf(name ?? ""));

const ASKING = /(^|[^\S\u2003])@([^\s@]{0,30})$/;

/** What is being looked for, once an @ is typed: where it starts, and by what. */
export const askedAt = (
  text: string,
  caret: number
): { from: number; words: string } | null => {
  const found = ASKING.exec(text.slice(0, caret));
  return found
    ? {
        from: found.index + (found[1]?.length ?? 0),
        words: (found[2] ?? "").toLowerCase(),
      }
    : null;
};

/** Puts a name in place of the @ and what was typed after it. */
export const putName = (
  text: string,
  from: number,
  caret: number,
  name: string
): { caret: number; text: string } => {
  const before = text.slice(0, from);
  const after = text.slice(caret);
  const mark = `${markOf(name)}${after.startsWith(" ") ? "" : " "}`;
  return { caret: before.length + mark.length, text: before + mark + after };
};

/** The name just before the caret, which one Backspace takes off whole. */
export const nameBefore = <T extends NamedReference>(
  text: string,
  caret: number,
  references: readonly T[]
): T | undefined =>
  references.find(
    (r) => r.name && text.slice(0, caret).endsWith(markOf(r.name))
  );

/** Plain spaces only: the em space before another name has to stay. */
const LEADING = /^ +/;
const SPACES = / {2,}/g;

/** The words with a name taken out of them. */
export const withoutName = (text: string, { name }: NamedReference): string =>
  name
    ? text.replace(markOf(name), "").replace(SPACES, " ").replace(LEADING, "")
    : text;

const FILE_END = /\.[a-z0-9]{2,5}$/i;
/** A file's made-up name, which would mean nothing in a sentence. */
const MADE_UP = /^[0-9a-f-]{16,}$/i;
const BETWEEN = /[\s_@-]+/g;
const LONGEST = 28;

/** A short name for a picture, not yet taken by another reference. */
export const nameFor = (
  title: string | null | undefined,
  fallback: string,
  references: readonly NamedReference[]
): string => {
  const words = (title ?? "")
    .replace(FILE_END, "")
    .replace(BETWEEN, " ")
    .trim();
  const bare = (title ?? "").replace(FILE_END, "");
  const long = words && !MADE_UP.test(bare) ? words : fallback;
  const short =
    long.length > LONGEST
      ? long.slice(0, long.lastIndexOf(" ", LONGEST) + 1 || LONGEST).trim()
      : long;
  const taken = new Set(references.map((r) => r.name));
  let name = short;
  for (let n = 2; taken.has(name); n += 1) {
    name = `${short} ${n}`;
  }
  return name;
};

/**
 * The words as a model reads them: each name, and which of the pictures sent
 * along it is. One that isn't sent is only its name.
 */
export const wordsToSend = (
  text: string,
  references: readonly NamedReference[],
  sent: readonly CoverReference[]
): string =>
  named(references)
    .reduce((words, { name, url }) => {
      const at = sent.findIndex((r) => r.url === url);
      const said = at < 0 ? name : `${name} (attached picture ${at + 1})`;
      return words.replaceAll(markOf(name), said);
    }, text)
    .trim();
