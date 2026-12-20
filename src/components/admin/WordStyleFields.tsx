import { useContext, useId, useRef, useState } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { conceptFontStack } from "../../../config/conceptFont.js";
import {
  WORD_WEIGHTS,
  type WordStyle,
  wordsOf,
} from "../../../config/conceptWords.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Checkbox } from "../ui/checkbox";
import {
  ConceptField,
  ConceptSelect,
  NumberField,
  optionsOf,
} from "./ConceptControls";
import { ConceptBrandContext, ConceptFontField } from "./ConceptFontField";
import { ConceptColorField } from "./ReviewConceptBrand";
import "./WordStyleFields.css";

/** Font 2: the look every word painted with it shares. */
type Look = Omit<WordStyle, "word">;

const WEIGHT_OPTIONS = optionsOf([
  ["", "The text's"],
  ...WORD_WEIGHTS.map((w): [string, string] => [String(w), String(w)]),
]);

/** A look with its unset parts left out. */
const tidy = (look: Look): Look =>
  Object.fromEntries(
    Object.entries(look).filter(([, v]) => v !== undefined && v !== false)
  ) as Look;

/** Font 2 as the word styles store it: one entry per word painted with it. */
const asStyles = (look: Look, words: number[]): WordStyle[] =>
  [...new Set(words)]
    .sort((a, b) => a - b)
    .map((word) => ({ word, ...tidy(look) }));

/**
 * Two fonts for a text's words. Font 1 is the text's own type (its Type or
 * Title group). Font 2 is set here once: typeface, weight, size, color,
 * italic. Pick a brush and click words, or drag across them, to paint them
 * with that font; Shift-click paints every word between. Changing Font 2
 * changes every word painted with it. The words live on the element, so
 * wherever it is nested (a card's slot, a kit component) they go with it.
 */
export function WordStyleFields({
  brandDoc: ownDoc,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  const panelDoc = useContext(ConceptBrandContext);
  const brandDoc = ownDoc ?? panelDoc;
  const italicId = useId();
  const words = wordsOf(element.kind, element.text);
  const order = words.map((w) => w.word);
  const styles = element.wordStyles ?? [];
  // Off until asked for: most text has one font, and the panel stays short.
  const [on, setOn] = useState(styles.length > 0);
  const painted = new Set(styles.map((s) => s.word));
  // Font 2's look: the words' (they share it), or one set before any word.
  const [draft, setDraft] = useState<Look>({});
  const look: Look = styles[0]
    ? (({ word: _w, ...rest }) => rest)(styles[0])
    : draft;
  const [brush, setBrush] = useState<1 | 2>(2);
  /** Whether a press is down on the words: dragging paints them. */
  const painting = useRef<{ down: boolean }>({ down: false });
  const last = useRef<number | null>(null);

  // A word painted before Font 2 is set takes the typeface the field shows,
  // so it is kept (a word style that sets nothing is dropped).
  const shown: Look = {
    face: {
      fontFamily: element.fontFamily,
      fontId: element.fontId,
      fontRef: element.fontRef,
      fontVar: element.fontVar,
    },
  };
  const save = (nextLook: Look, nextWords: number[]) =>
    onChange({
      wordStyles: asStyles(
        Object.keys(tidy(nextLook)).length ? nextLook : shown,
        nextWords
      ),
    });
  const setLook = (patch: Look) => {
    const next = { ...look, ...patch };
    setDraft(next);
    save(next, [...painted]);
  };
  const paint = (targets: number[]) => {
    const next = new Set(painted);
    for (const w of targets) {
      if (brush === 2) {
        next.add(w);
      } else {
        next.delete(w);
      }
    }
    save(look, [...next]);
  };
  /** Every word between the last one painted and this one, both included. */
  const between = (word: number) => {
    const from = last.current === null ? -1 : order.indexOf(last.current);
    const to = order.indexOf(word);
    if (from < 0) {
      return [word];
    }
    const [a, b] = from < to ? [from, to] : [to, from];
    return order.slice(a, b + 1);
  };
  if (!words.length) {
    return null;
  }
  const font1 = conceptFontStack(
    element.fontFamily,
    element.fontRef,
    element.fontId
  );
  const face2 = look.face;
  const font2 = face2
    ? conceptFontStack(face2.fontFamily, face2.fontRef, face2.fontId)
    : font1;
  return (
    <div className="word-styles">
      <label className="review-concepts__check">
        <input
          aria-checked={on}
          aria-label="Second font for some words"
          checked={on}
          onChange={(event) => setOn(event.target.checked)}
          role="switch"
          type="checkbox"
        />
        Second font for some words
      </label>
      {on ? (
        <>
          <div className="word-styles__fonts">
            <span className="word-styles__label">
              Font 2 (Font 1 is the text's own)
            </span>
            <ConceptFontField
              brandDoc={brandDoc}
              family={face2?.fontFamily ?? element.fontFamily}
              fontId={face2?.fontId ?? element.fontId}
              fontRef={face2?.fontRef ?? element.fontRef}
              fontVar={face2?.fontVar}
              label="Font 2 typeface"
              onChange={(next) => setLook({ face: next })}
            />
            <ConceptField label="Font 2 weight">
              <ConceptSelect
                label="Font 2 weight"
                onChange={(v) =>
                  setLook({ fontWeight: v ? Number(v) : undefined })
                }
                options={WEIGHT_OPTIONS}
                value={String(look.fontWeight ?? "")}
              />
            </ConceptField>
            <NumberField
              label="Font 2 size"
              max={400}
              onChange={(fontSize) => setLook({ fontSize })}
              value={look.fontSize ?? element.fontSize}
            />
            <ConceptColorField
              ariaLabel="Font 2 color"
              brandDoc={brandDoc}
              label="Font 2 color"
              onChange={(color) => setLook({ color })}
              value={look.color ?? element.color}
            />
            <label className="review-concepts__check" htmlFor={italicId}>
              <Checkbox
                checked={Boolean(look.italic)}
                id={italicId}
                onChange={(event) =>
                  setLook({ italic: event.target.checked || undefined })
                }
              />
              <span>Italic</span>
            </label>
          </div>
          <fieldset className="word-styles__brush">
            <legend className="word-styles__label">
              Paint words with (click, drag, or Shift-click for a run)
            </legend>
            {([1, 2] as const).map((n) => (
              <button
                aria-pressed={brush === n}
                className="word-styles__brush-button"
                key={n}
                onClick={() => setBrush(n)}
                style={{ fontFamily: n === 1 ? font1 : font2 }}
                type="button"
              >
                Font {n}
              </button>
            ))}
          </fieldset>
          <div
            className="word-styles__words"
            onPointerLeave={() => {
              painting.current.down = false;
            }}
            onPointerUp={() => {
              painting.current.down = false;
            }}
          >
            {words.map((w) => (
              <button
                aria-label={`${w.text}: Font ${painted.has(w.word) ? 2 : 1}`}
                className="word-styles__word"
                data-font={painted.has(w.word) ? 2 : 1}
                key={w.word}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    paint([w.word]);
                    last.current = w.word;
                  }
                }}
                onPointerDown={(event) => {
                  event.preventDefault();
                  painting.current.down = true;
                  paint(event.shiftKey ? between(w.word) : [w.word]);
                  last.current = w.word;
                }}
                onPointerEnter={() => {
                  if (painting.current.down) {
                    paint([w.word]);
                    last.current = w.word;
                  }
                }}
                style={{ fontFamily: painted.has(w.word) ? font2 : font1 }}
                type="button"
              >
                {w.text}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
