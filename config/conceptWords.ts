import { bounded, isHex } from "./conceptValues.js";
import type { ReviewConceptElement } from "./reviewConcept.js";

/**
 * A text's words, each with its own type where it is set: a word in
 * another typeface, weight, size or color ("Where *scientific* knowledge").
 * Kept by the word's place in the text (0 for the first word), so editing
 * the words keeps each style on the word in that place.
 */

type Face = Pick<
  ReviewConceptElement,
  "fontFamily" | "fontId" | "fontRef" | "fontVar"
>;

export interface WordStyle {
  color?: string;
  /** The word's typeface; without it, the text's own. */
  face?: Face;
  fontSize?: number;
  fontWeight?: number;
  italic?: boolean;
  /** Which word: its place among the text's words, from 0. */
  word: number;
}

export interface WordStyled {
  /** The type settings it set itself over its Text component. */
  textOwn?: string[];
  /**
   * The kit's Text component this one's words are set in: its typeface,
   * size, weight, line height and word styles (conceptTextStyle.ts).
   */
  textStyleId?: string;
  /** Words set in their own type (conceptWords.ts). */
  wordStyles?: WordStyle[];
}

export const MAX_WORD_STYLES = 200;

/**
 * A card's body words are numbered from here, its title's from 0: each part
 * counts its own, so a title styled in the kit stays on the title of a copy
 * whose title has fewer words.
 */
export const BODY_WORDS = 1000;
const MAX_WORD = BODY_WORDS * 2;
export const WORD_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

const SPACE = /(\s+)/;
const STYLE_ID = /^[a-z0-9-]{1,64}$/i;
const TEXT_OWN = new Set([
  "fontFamily",
  "fontId",
  "fontRef",
  "fontVar",
  "fontSize",
  "fontWeight",
  "lineHeight",
]);
const BLANK = /^\s+$/;

/** The text as words and the space between them, each word numbered. */
export const textWords = (
  text: string
): { space: boolean; text: string; word: number }[] => {
  let word = -1;
  return text
    .split(SPACE)
    .filter((part) => part !== "")
    .map((part) => {
      const space = BLANK.test(part);
      if (!space) {
        word += 1;
      }
      return { space, text: part, word: space ? -1 : word };
    });
};

/**
 * The words a component's styles are kept against: a card's title words
 * from 0 and its body's from BODY_WORDS; any other text's from 0.
 */
export const wordsOf = (
  kind: string,
  text: string
): { text: string; word: number }[] => {
  const words = (part: string, from: number) =>
    textWords(part)
      .filter((p) => !p.space)
      .map((p) => ({ text: p.text, word: p.word + from }));
  if (kind !== "card") {
    return words(text, 0);
  }
  const [title = "", ...body] = text.split("\n");
  return [...words(title, 0), ...words(body.join("\n"), BODY_WORDS)];
};

/** Whether a word style sets anything. */
export const setsAnything = (style: Omit<WordStyle, "word">): boolean =>
  Object.values(style).some((v) => v !== undefined);

type FaceCheck = (
  family: unknown,
  ref: unknown,
  id: unknown,
  v?: unknown
) => Face;

/** One word's style, kept when it is well formed and sets something. */
const cleanWord = (item: unknown, face: FaceCheck): WordStyle | null => {
  const w = item as Partial<WordStyle> | null;
  const at = w?.word ?? -1;
  if (!(w && Number.isInteger(at) && at >= 0 && at < MAX_WORD)) {
    return null;
  }
  const look: Omit<WordStyle, "word"> = {
    ...(isHex(w.color) ? { color: w.color } : {}),
    ...(w.face && typeof w.face === "object"
      ? {
          face: face(
            w.face.fontFamily,
            w.face.fontRef,
            w.face.fontId,
            w.face.fontVar
          ),
        }
      : {}),
    ...(typeof w.fontSize === "number"
      ? { fontSize: bounded(w.fontSize, 6, 400, 16) }
      : {}),
    ...(WORD_WEIGHTS.includes(w.fontWeight as number)
      ? { fontWeight: w.fontWeight }
      : {}),
    ...(typeof w.italic === "boolean" ? { italic: w.italic } : {}),
  };
  return setsAnything(look) ? { word: w.word as number, ...look } : null;
};

/**
 * The word styles kept: each word once (the last style given wins), with
 * only well-formed values. `face` checks a typeface (fontSelection).
 */
export const cleanWords = (
  raw: Partial<ReviewConceptElement>,
  face: FaceCheck
): WordStyled => {
  const own = Array.isArray(raw.textOwn)
    ? raw.textOwn.filter((k) => TEXT_OWN.has(k))
    : [];
  const textStyle =
    typeof raw.textStyleId === "string" && STYLE_ID.test(raw.textStyleId)
      ? {
          textStyleId: raw.textStyleId,
          ...(own.length ? { textOwn: [...new Set(own)] } : {}),
        }
      : {};
  if (!Array.isArray(raw.wordStyles)) {
    return textStyle;
  }
  const kept = new Map<number, WordStyle>();
  for (const item of raw.wordStyles.slice(0, MAX_WORD_STYLES * 2)) {
    const style = cleanWord(item, face);
    if (style) {
      kept.set(style.word, style);
    }
  }
  const wordStyles = [...kept.values()]
    .sort((a, b) => a.word - b.word)
    .slice(0, MAX_WORD_STYLES);
  return wordStyles.length ? { ...textStyle, wordStyles } : textStyle;
};
