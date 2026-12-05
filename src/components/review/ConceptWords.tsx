import type { CSSProperties } from "react";
import { conceptFontStack } from "../../../config/conceptFont.js";
import { textWords, type WordStyle } from "../../../config/conceptWords.js";
import { useConceptFont } from "./useConceptFont";

/** A word's own type, over the text's (conceptWords.ts). */
const wordCss = (style: WordStyle): CSSProperties => ({
  color: style.color,
  fontFamily:
    style.face &&
    conceptFontStack(
      style.face.fontFamily,
      style.face.fontRef,
      style.face.fontId,
      style.face.fontVar
    ),
  fontSize: style.fontSize,
  fontStyle: style.italic ? "italic" : undefined,
  fontWeight: style.fontWeight,
});

function Word({ style, text }: { style: WordStyle; text: string }) {
  useConceptFont(
    style.face?.fontFamily ?? "",
    style.face?.fontRef,
    style.face?.fontId
  );
  return (
    <span data-word={style.word} style={wordCss(style)}>
      {text}
    </span>
  );
}

/**
 * A text with some words in their own type: each such word in a span of
 * its own, the rest as they are. The space after a styled word is set in
 * that word's type too: in the text's own face it can be far wider (a
 * script's space, between words set in a sans).
 */
export function ConceptWords({
  styles,
  text,
}: {
  styles: WordStyle[];
  text: string;
}) {
  const byWord = new Map(styles.map((s) => [s.word, s]));
  const parts = textWords(text);
  return parts.map((part, i) => {
    if (part.space) {
      const before = parts[i - 1];
      const style = before && byWord.get(before.word);
      return style ? (
        // biome-ignore lint/suspicious/noArrayIndexKey: a part is its place in the text
        <span key={i} style={wordCss(style)}>
          {part.text}
        </span>
      ) : (
        part.text
      );
    }
    const style = byWord.get(part.word);
    return style ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: a part is its place in the text
      <Word key={i} style={style} text={part.text} />
    ) : (
      part.text
    );
  });
}
