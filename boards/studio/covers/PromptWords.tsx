import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { MAX_COVER_REFERENCES } from "../../../config/coverModels";
import { MAX_COVER_IDEA } from "../../../config/coverScene";
import { MENU_ID, MentionMenu, type MenuKeys, optionId } from "./MentionMenu";
import {
  askedAt,
  isNamedIn,
  nameBefore,
  nameFor,
  piecesOf,
  putName,
  withoutName,
} from "./mentions";
import {
  LABEL,
  modeOf,
  PLACEHOLDER,
  THEMED_LABEL,
  themedPlaceholder,
} from "./promptCopy";
import { putSlot, slotsFor, type WordSlot } from "./themes/slotWords";
import { useThemesHere } from "./themes/useThemes";
import type { CoverStudio } from "./useCoverStudio";
import type { Picture } from "./usePictures";

/**
 * The words, large. An @ names a picture to go by, shown where it is named.
 *
 * A text box can't hold a picture, so what is read is a copy of the words
 * behind it, letter for letter in the same place, and the box itself shows
 * only its caret and selection. The copy is also what makes it grow.
 */
export function PromptWords({
  onSend,
  studio,
}: {
  onSend: () => void;
  studio: CoverStudio;
}) {
  const { box, model, onText, references, setReferences, text } = studio;
  const mode = modeOf(studio);
  const themes = useThemesHere();
  const themed = themes?.on ? themes : null;
  const canWrite = Boolean(themes?.canWrite);
  // A theme can hold a picture as it is, whatever the model takes.
  const canName =
    mode !== "change" &&
    (model.references !== "none" || Boolean(themed?.pictures));
  const placeholder = themed ? themedPlaceholder(themed) : PLACEHOLDER[mode];
  const [asking, setAsking] = useState<ReturnType<typeof askedAt>>(null);
  const [active, setActive] = useState(0);
  const keys = useRef<MenuKeys | null>(null);
  const area = useRef<HTMLDivElement>(null);

  const look = useCallback(
    (words: string, caret: number) =>
      setAsking(canName || canWrite ? askedAt(words, caret) : null),
    [canName, canWrite]
  );
  /** Closes the list once the focus is on neither the words nor the list. */
  const leave = () =>
    setTimeout(() => {
      if (!area.current?.contains(document.activeElement)) {
        setAsking(null);
      }
    }, 150);
  /** Puts the caret back, once the new words are in the box. */
  const caretTo = (at: number) =>
    setTimeout(() => {
      box.current?.focus();
      box.current?.setSelectionRange(at, at);
    }, 0);

  const type = (next: string, caret: number) => {
    onText(next);
    look(next, caret);
    const lost = references.filter(
      (r) => isNamedIn(text, r) && !isNamedIn(next, r)
    );
    if (lost.length > 0) {
      setReferences(references.filter((r) => !lost.includes(r)));
    }
  };

  const pick = ({ title, url }: Picture, fallback: string) => {
    const caret = box.current?.selectionStart ?? text.length;
    const had = references.find((r) => r.url === url);
    const others = references.filter((r) => r !== had);
    if (!asking) {
      return;
    }
    if (had && isNamedIn(text, had)) {
      toast.info("That picture is already in the words");
      return;
    }
    if (others.length >= MAX_COVER_REFERENCES) {
      toast.error(`A cover takes up to ${MAX_COVER_REFERENCES} references`);
      return;
    }
    const name = nameFor(title, fallback, others);
    const put = putName(text, asking.from, caret, name);
    setReferences([
      ...others,
      { name, url, use: model.references === "any" ? "subject" : "style" },
    ]);
    onText(put.text);
    setAsking(null);
    caretTo(put.caret);
  };

  const pickSlot = (slot: WordSlot) => {
    if (!asking) {
      return;
    }
    const caret = box.current?.selectionStart ?? text.length;
    const put = putSlot(text, asking.from, caret, slot);
    onText(put.text);
    setAsking(null);
    caretTo(put.caret);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      onSend();
      return;
    }
    if (asking && e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setAsking(null);
      return;
    }
    if (asking && keys.current?.(e.key)) {
      e.preventDefault();
      return;
    }
    const { selectionEnd, selectionStart } = e.currentTarget;
    const whole =
      e.key === "Backspace" && selectionStart === selectionEnd
        ? nameBefore(text, selectionStart, references)
        : undefined;
    if (whole) {
      e.preventDefault();
      const next = withoutName(text, whole);
      type(next, 0);
      caretTo(Math.max(selectionStart - (text.length - next.length), 0));
    }
  };

  return (
    <div className="prompt-words" ref={area}>
      <div className="prompt-words__scroll">
        <div
          aria-hidden
          className="prompt-words__copy"
          data-empty={text === ""}
        >
          {text === "" ? placeholder : null}
          {piecesOf(text, references).map((piece, i) =>
            piece.picture ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: pieces of one text, known only by place
              <span className="prompt-words__name" key={i}>
                <img alt="" height={24} src={piece.picture} width={24} />
                {piece.text}
              </span>
            ) : (
              <span
                className={piece.slot ? "prompt-words__slot" : undefined}
                // biome-ignore lint/suspicious/noArrayIndexKey: pieces of one text, known only by place
                key={i}
              >
                {piece.text}
              </span>
            )
          )}
          {"\u200b"}
        </div>
        <textarea
          aria-activedescendant={asking ? optionId(active) : undefined}
          aria-autocomplete="list"
          aria-controls={asking ? MENU_ID : undefined}
          aria-expanded={asking !== null}
          aria-label={themed ? THEMED_LABEL : LABEL[mode]}
          className="prompt-words__box"
          maxLength={mode === "change" ? 400 : MAX_COVER_IDEA}
          onBlur={leave}
          onChange={(e) => type(e.target.value, e.target.selectionStart)}
          onKeyDown={onKeyDown}
          onSelect={(e) => look(text, e.currentTarget.selectionStart)}
          placeholder={placeholder}
          ref={box}
          role="combobox"
          rows={1}
          value={text}
        />
      </div>
      {asking ? (
        <MentionMenu
          keys={keys}
          onActive={setActive}
          onLeave={leave}
          onPick={pick}
          onSlot={pickSlot}
          pictures={canName}
          slots={canWrite ? slotsFor(asking.words, themes?.toWrite ?? []) : []}
          words={asking.words}
        />
      ) : null}
    </div>
  );
}
