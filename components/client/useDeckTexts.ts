import { useMemo, useRef, useState } from "react";
import type { DeckText } from "../../config/deckTexts";
import type { BoardItem } from "../../types";
import { linesOf, movedText, newDeckText } from "./deckTexts";

/** How much a size step grows or shrinks a text element. */
export const SIZE_STEP = 1.1;

/**
 * A copy's own text elements, and the edits on them: change, move, resize,
 * delete and add. Until the copy has its own, the design's words a line
 * each (`words`: a copy's words from before it had elements).
 */
export const useDeckTexts = (
  design: BoardItem[],
  saved: DeckText[] | null | undefined,
  words: Record<string, string> | undefined,
  onEdit: () => void
) => {
  const [own, setOwn] = useState<DeckText[] | null>(saved ?? null);
  // A text element as it was when a drag on it began.
  const dragFrom = useRef<DeckText | null>(null);
  const texts = useMemo(
    () => own ?? linesOf(design, words),
    [design, own, words]
  );
  const edit = (change: (was: DeckText[]) => DeckText[]) => {
    setOwn(change(texts));
    onEdit();
  };
  const patch = (textId: string, change: (text: DeckText) => DeckText) =>
    edit((was) => was.map((one) => (one.id === textId ? change(one) : one)));
  return {
    add: (frame: BoardItem): DeckText => {
      const made = newDeckText(frame, texts);
      edit((was) => [...was, made]);
      return made;
    },
    move: (
      text: DeckText,
      frame: BoardItem,
      dx: number,
      dy: number,
      done: boolean
    ) => {
      const from = dragFrom.current ?? text;
      dragFrom.current = done ? null : from;
      patch(text.id, () => movedText(from, frame, dx, dy));
    },
    remove: (textId: string) =>
      edit((was) => was.filter((one) => one.id !== textId)),
    resize: (textId: string, frame: BoardItem, by: number) =>
      patch(textId, (one) => ({
        ...one,
        fontSize: Math.max(
          4,
          Math.round((one.fontSize ?? one.height / 1.25) * by)
        ),
        height: Math.max(4, Math.round(one.height * by)),
        width: Math.min(frame.width, Math.round(one.width * by)),
      })),
    setBody: (textId: string, body: string) =>
      // One line per element: a new line is a new element.
      patch(textId, (one) => ({ ...one, body: body.replace(/\n+/g, " ") })),
    texts,
  };
};
