import { ArrowDown } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { GuideFilm } from "./GuideFilm";
import { GuideSlotView, hasSlot } from "./GuideHub";
import "./GuideHero.css";
import "./RiseText.css";

/**
 * The top of the brand guide: the screen in the brand's ink, its name set
 * edge to edge in its headline face, and its cover picture in a card under
 * it, the way a brand hub opens (Perplexity's, for one), but with the name
 * never covered. A small arrow at the foot goes down to the index. The name is fitted
 * to the width by measuring it, so any name in any face fills the line.
 */

/** The size the name is measured at, before it is scaled to fit. */
const MEASURE_PX = 100;

/** The name's size, in pixels, that fills the width of its box. */
const useFittedName = (name: string) => {
  const box = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<number | null>(null);
  useLayoutEffect(() => {
    const room = box.current;
    const text = word.current;
    // An empty name measures zero wide, so there is nothing to fit.
    if (!(room && text && name)) {
      return;
    }
    const fit = () => {
      // Measured at a known size, then put back as React set it.
      const was = text.style.fontSize;
      text.style.fontSize = `${MEASURE_PX}px`;
      const wide = text.getBoundingClientRect().width;
      text.style.fontSize = was;
      if (wide > 0) {
        setSize((room.clientWidth / wide) * MEASURE_PX);
      }
    };
    fit();
    // Again once the brand's face has loaded: a fallback face is wider.
    void document.fonts?.ready.then(fit);
    const watch = new ResizeObserver(fit);
    watch.observe(room);
    return () => watch.disconnect();
  }, [name]);
  return { box, size, word };
};

export function GuideHero({
  doc,
  name,
  onDown,
}: {
  doc: BrandKitDoc;
  name: string;
  /** Goes down to what follows the hero. */
  onDown: () => void;
}) {
  const { box, size, word } = useFittedName(name);
  // The film, when the kit has one, takes the card's place over the cover.
  const film = doc.film ?? null;
  const cover = !film && hasSlot(doc, "cover");
  return (
    <section
      className="guide-hero"
      data-cover={cover || film ? true : undefined}
      data-ready={size === null ? undefined : true}
      id="top"
    >
      <div className="guide-hero__name-box" ref={box}>
        <h1
          aria-label={name}
          className="guide-hero__name rise-title"
          data-in={size === null ? undefined : true}
        >
          <span
            aria-hidden="true"
            className="rise-title__word"
            ref={word}
            style={size ? { fontSize: `${size}px` } : undefined}
          >
            {[...name].map((letter, i) => (
              <span
                className="rise-title__letter"
                // biome-ignore lint/suspicious/noArrayIndexKey: letters repeat
                key={i}
                style={{ "--i": i } as React.CSSProperties}
              >
                {letter.replace(" ", " ")}
              </span>
            ))}
          </span>
        </h1>
      </div>
      {film ? (
        <div className="guide-hero__card">
          <GuideFilm film={film} />
        </div>
      ) : null}
      {cover ? (
        <div className="guide-hero__card">
          <GuideSlotView doc={doc} ratio="auto" slot="cover" />
        </div>
      ) : null}
      <button
        aria-label="Down to the index"
        className="guide-hero__down"
        onClick={onDown}
        type="button"
      >
        <ArrowDown aria-hidden size={18} />
      </button>
    </section>
  );
}
