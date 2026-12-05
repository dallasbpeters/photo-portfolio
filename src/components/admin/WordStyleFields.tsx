import { useContext, useId, useState } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  setsAnything,
  WORD_WEIGHTS,
  type WordStyle,
  wordsOf,
} from "../../../config/conceptWords.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Button } from "../ui/button";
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

type Look = Omit<WordStyle, "word">;

const WEIGHT_OPTIONS = optionsOf([
  ["", "The text's"],
  ...WORD_WEIGHTS.map((w): [string, string] => [String(w), String(w)]),
]);

/** The styles with `look` merged onto each picked word ("" keys clear). */
const styled = (
  styles: WordStyle[],
  picked: number[],
  look: Partial<Record<keyof Look, Look[keyof Look] | undefined>>
): WordStyle[] => {
  const byWord = new Map(styles.map((s) => [s.word, s]));
  for (const word of picked) {
    const next = { ...byWord.get(word), ...look, word } as WordStyle;
    for (const key of Object.keys(next) as (keyof WordStyle)[]) {
      if (next[key] === undefined) {
        delete next[key];
      }
    }
    const { word: _w, ...rest } = next;
    if (setsAnything(rest)) {
      byWord.set(word, next);
    } else {
      byWord.delete(word);
    }
  }
  return [...byWord.values()].sort((a, b) => a.word - b.word);
};

/**
 * A text's words, each one clickable to give it its own type: typeface,
 * weight, size, color, italic. Shift-click picks a run of words. The
 * styles live on the text element, so wherever it is nested (a card's
 * slot, a group, a kit component) they go with it.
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
  const [picked, setPicked] = useState<number[]>([]);
  const italicId = useId();
  // A card's title and body are numbered apart (conceptWords.ts wordsOf).
  const words = wordsOf(element.kind, element.text);
  const order = words.map((w) => w.word);
  const styles = element.wordStyles ?? [];
  const byWord = new Map(styles.map((s) => [s.word, s]));
  const live = picked.filter((w) => order.includes(w));
  const first = live[0] === undefined ? undefined : byWord.get(live[0]);
  const set = (look: Parameters<typeof styled>[2]) =>
    onChange({ wordStyles: styled(styles, live, look) });
  // Shift-click picks every word between, in the order they are shown.
  const pick = (word: number, range: boolean) => {
    const anchor = live.at(-1);
    if (range && anchor !== undefined) {
      const [a, b] = [order.indexOf(anchor), order.indexOf(word)].sort(
        (x, y) => x - y
      );
      setPicked(order.slice(a, b + 1));
      return;
    }
    setPicked(live.length === 1 && live[0] === word ? [] : [word]);
  };
  if (!words.length) {
    return null;
  }
  const face = first?.face ?? element;
  return (
    <div className="word-styles">
      <span className="word-styles__label">
        Words: click one for its own type, Shift-click for several
      </span>
      <div className="word-styles__words">
        {words.map((w) => (
          <button
            aria-pressed={live.includes(w.word)}
            className="word-styles__word"
            data-styled={byWord.has(w.word) || undefined}
            key={w.word}
            onClick={(event) => pick(w.word, event.shiftKey)}
            type="button"
          >
            {w.text}
          </button>
        ))}
      </div>
      {live.length ? (
        <div className="word-styles__fields">
          <ConceptFontField
            brandDoc={brandDoc}
            family={face.fontFamily}
            fontId={face.fontId}
            fontRef={face.fontRef}
            fontVar={face.fontVar}
            label="Word typeface"
            onChange={(next) => set({ face: next })}
          />
          <ConceptField label="Word weight">
            <ConceptSelect
              label="Word weight"
              onChange={(v) => set({ fontWeight: v ? Number(v) : undefined })}
              options={WEIGHT_OPTIONS}
              value={String(first?.fontWeight ?? "")}
            />
          </ConceptField>
          <NumberField
            label="Word size"
            max={400}
            onChange={(fontSize) => set({ fontSize })}
            value={first?.fontSize ?? element.fontSize}
          />
          <ConceptColorField
            ariaLabel="Word color"
            brandDoc={brandDoc}
            label="Word color"
            onChange={(color) => set({ color })}
            value={first?.color ?? element.color}
          />
          <label className="review-concepts__check" htmlFor={italicId}>
            <Checkbox
              checked={Boolean(first?.italic)}
              id={italicId}
              onChange={(event) =>
                set({ italic: event.target.checked || undefined })
              }
            />
            <span>Italic</span>
          </label>
          <Button
            onClick={() =>
              set({
                color: undefined,
                face: undefined,
                fontSize: undefined,
                fontWeight: undefined,
                italic: undefined,
              })
            }
            size="sm"
            type="button"
            variant="outline"
          >
            Back to the text's type
          </Button>
        </div>
      ) : null}
    </div>
  );
}
