import { type RefObject, useEffect, useState } from "react";
import { type Picture, usePictures } from "./usePictures";

/**
 * What an @ in the words opens: pictures to name, a few of them, from one
 * collection at a time. Typing on narrows them; the arrows and Enter pick
 * without leaving the words.
 */

const SHOWN = 12;

/** Given a key pressed in the words; says whether it was used here. */
export type MenuKeys = (key: string) => boolean;

export const MENU_ID = "cover-mentions";
export const optionId = (i: number): string => `${MENU_ID}-${i}`;

export function MentionMenu({
  keys,
  onActive,
  onLeave,
  onPick,
  words,
}: {
  keys: RefObject<MenuKeys | null>;
  /** Which one Enter would pick, for the words to say. */
  onActive: (index: number) => void;
  /** Its own list of places was left. */
  onLeave: () => void;
  onPick: (picture: Picture, fallback: string) => void;
  words: string;
}) {
  const { from, isLoading, name, pictures, setFrom, sources } = usePictures();
  const [at, setAt] = useState(0);
  const shown = pictures
    .filter((p) => !words || (p.title ?? "").toLowerCase().includes(words))
    .slice(0, SHOWN);
  const active = Math.min(at, Math.max(shown.length - 1, 0));
  const pick = (i: number) => {
    const picture = shown[i];
    if (picture) {
      onPick(picture, `${name} ${pictures.indexOf(picture) + 1}`);
    }
  };

  useEffect(() => onActive(active), [active, onActive]);
  useEffect(() => {
    keys.current = (key) => {
      if (shown.length === 0) {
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
        setAt((active + step + shown.length) % shown.length);
      }
      return Boolean(step);
    };
    return () => {
      keys.current = null;
    };
  });

  return (
    <div className="mention">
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
          id={MENU_ID}
          role="listbox"
        >
          {shown.map((picture, i) => (
            <button
              aria-label={picture.title ?? `${name} ${i + 1}`}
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
          ))}
        </div>
      ) : (
        <p className="cover-maker__label">
          {isLoading ? "Loading…" : "No picture here by that name."}
        </p>
      )}
    </div>
  );
}
