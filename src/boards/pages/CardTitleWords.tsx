import { useRef, useState } from "react";
import type { FramerValue } from "../../../config/framerComponent.js";
import { titleWordsOf } from "../../../config/stageHeader.js";
import "../../components/admin/WordStyleFields.css";

const WHITESPACE = /\s+/;

/**
 * A Stage card's headline split between two fonts: Title font for most
 * words, Title font 2 for the ones painted here. Pick a brush, then click a
 * word, drag across words, or Shift-click for a run. Stored as the painted
 * words' places, "1,2", so the headline's words can change around them.
 */
export function CardTitleWords({
  onChange,
  title,
  value,
}: {
  onChange: (value: FramerValue) => void;
  title: string;
  value: FramerValue | undefined;
}) {
  const words = title.split(WHITESPACE).filter(Boolean);
  const painted = titleWordsOf(value);
  const [brush, setBrush] = useState<1 | 2>(2);
  const down = useRef<{ on: boolean }>({ on: false });
  const last = useRef<number | null>(null);
  if (words.length === 0) {
    return null;
  }
  const paint = (targets: number[]) => {
    const next = new Set(painted);
    for (const w of targets) {
      if (brush === 2) {
        next.add(w);
      } else {
        next.delete(w);
      }
    }
    onChange([...next].sort((a, b) => a - b).join(","));
  };
  const run = (to: number) => {
    const from = last.current ?? to;
    const [a, b] = from < to ? [from, to] : [to, from];
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  };
  return (
    <div className="word-styles">
      <fieldset className="word-styles__brush">
        <legend className="word-styles__label">
          Paint the title's words (click, drag, or Shift-click for a run)
        </legend>
        {([1, 2] as const).map((n) => (
          <button
            aria-pressed={brush === n}
            className="word-styles__brush-button"
            key={n}
            onClick={() => setBrush(n)}
            type="button"
          >
            {n === 1 ? "Title font" : "Title font 2"}
          </button>
        ))}
      </fieldset>
      <div
        className="word-styles__words"
        onPointerLeave={() => {
          down.current.on = false;
        }}
        onPointerUp={() => {
          down.current.on = false;
        }}
      >
        {words.map((text, i) => (
          <button
            aria-label={`${text}: Title font ${painted.has(i) ? 2 : 1}`}
            className="word-styles__word"
            data-font={painted.has(i) ? 2 : 1}
            // biome-ignore lint/suspicious/noArrayIndexKey: a word is its place in the title
            key={i}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                paint([i]);
                last.current = i;
              }
            }}
            onPointerDown={(event) => {
              event.preventDefault();
              down.current.on = true;
              paint(event.shiftKey ? run(i) : [i]);
              last.current = i;
            }}
            onPointerEnter={() => {
              if (down.current.on) {
                paint([i]);
                last.current = i;
              }
            }}
            type="button"
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
