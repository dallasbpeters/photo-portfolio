import { type RefObject, useEffect, useState } from "react";
import type { SLOTS, WordSlot } from "./themes/slotWords";
import { type Picture, usePictures } from "./usePictures";

/**
 * What an @ in the words opens: the parts of a theme to write, and pictures to
 * name, a few of them, from one collection at a time. Typing on narrows both;
 * the arrows and Enter pick without leaving the words.
 */

const SHOWN = 12;

/** Given a key pressed in the words; says whether it was used here. */
export type MenuKeys = (key: string) => boolean;

export const MENU_ID = "cover-mentions";
export const optionId = (i: number): string => `${MENU_ID}-${i}`;

/** The parts of the theme that can be written, first in the list. */
function SlotRow({
  active,
  onPick,
  slots,
}: {
  active: number;
  onPick: (slot: WordSlot) => void;
  slots: typeof SLOTS;
}) {
  return (
    <div
      aria-label="Words to write"
      className="mention__slots"
      id={MENU_ID}
      role="listbox"
    >
      {slots.map(({ id, note }, i) => (
        <button
          aria-selected={i === active}
          className="mention__slot"
          id={optionId(i)}
          key={id}
          onClick={() => onPick(id)}
          onMouseDown={(e) => e.preventDefault()}
          role="option"
          tabIndex={-1}
          type="button"
        >
          <span>@{id}</span>
          <span>{note}</span>
        </button>
      ))}
    </div>
  );
}

export function MentionMenu({
  keys,
  onActive,
  onLeave,
  onPick,
  onSlot,
  pictures: withPictures = true,
  slots = [],
  words,
}: {
  keys: RefObject<MenuKeys | null>;
  /** Which one Enter would pick, for the words to say. */
  onActive: (index: number) => void;
  /** Its own list of places was left. */
  onLeave: () => void;
  onPick: (picture: Picture, fallback: string) => void;
  onSlot?: (slot: WordSlot) => void;
  /** Whether pictures can be named too: some models take none. */
  pictures?: boolean;
  slots?: typeof SLOTS;
  words: string;
}) {
  const { from, isLoading, name, pictures, setFrom, sources } = usePictures();
  const [at, setAt] = useState(0);
  const shown = withPictures
    ? pictures
        .filter((p) => !words || (p.title ?? "").toLowerCase().includes(words))
        .slice(0, SHOWN)
    : [];
  // One run for the arrows: the parts to write, then the pictures.
  const count = slots.length + shown.length;
  const active = Math.min(at, Math.max(count - 1, 0));
  const pick = (i: number) => {
    const slot = slots[i];
    if (slot) {
      onSlot?.(slot.id);
      return;
    }
    const picture = shown[i - slots.length];
    if (picture) {
      onPick(picture, `${name} ${pictures.indexOf(picture) + 1}`);
    }
  };

  useEffect(() => onActive(active), [active, onActive]);
  useEffect(() => {
    keys.current = (key) => {
      if (count === 0) {
        return false;
      }
      if (key === "Enter" || key === "Tab") {
        pick(active);
        return true;
      }
      const step = { ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1 }[
        key
      ];
      if (step) {
        setAt((active + step + count) % count);
      }
      return Boolean(step);
    };
    return () => {
      keys.current = null;
    };
  });

  return (
    <div className="mention">
      {slots.length > 0 ? (
        <SlotRow
          active={active}
          onPick={(slot) => onSlot?.(slot)}
          slots={slots}
        />
      ) : null}
      {withPictures ? (
        <>
          <label className="mention__from">
            <span>Pictures from</span>
            <select
              className="studio__input"
              onBlur={onLeave}
              onChange={(e) => setFrom(e.target.value)}
              value={from}
            >
              {sources.map((source) => (
                <option key={source.id} value={source.id}>
                  {source.name}
                </option>
              ))}
            </select>
          </label>
          {shown.length > 0 ? (
            <div
              aria-label="Pictures to use"
              className="mention__grid"
              id={slots.length > 0 ? undefined : MENU_ID}
              role="listbox"
            >
              {shown.map((picture, n) => {
                const i = n + slots.length;
                return (
                  <button
                    aria-label={picture.title ?? `${name} ${n + 1}`}
                    aria-selected={i === active}
                    className="mention__one"
                    id={optionId(i)}
                    key={picture.url}
                    onClick={() => pick(i)}
                    // The words keep the caret, so what is typed next goes there.
                    onMouseDown={(e) => e.preventDefault()}
                    role="option"
                    tabIndex={-1}
                    type="button"
                  >
                    <img
                      alt=""
                      height={96}
                      loading="lazy"
                      src={picture.url}
                      width={128}
                    />
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="cover-maker__label">
              {isLoading ? "Loading…" : "No picture here by that name."}
            </p>
          )}
        </>
      ) : null}
    </div>
  );
}
