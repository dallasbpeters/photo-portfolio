import { type CSSProperties, useState } from "react";
import type { TypefaceEntry } from "../../../config/brandKit.js";
import { parseFontRef } from "../../../config/fontRef.js";
import { copyText } from "./GuideHub";

/**
 * The working parts of the Typography section: a line to type into with the
 * face, weight and size under the reader's hand, and the character set with
 * the chosen glyph shown large, its code point beside it, ready to copy.
 */

export const familyOf = (face: TypefaceEntry) =>
  `"${parseFontRef(face.ref)?.family ?? face.name}", var(--font-sans)`;

const DEFAULT_WEIGHTS = [400, 700];
const SIZE_MIN = 24;
const SIZE_MAX = 160;
const SIZE_START = 88;

function FacePills({
  faces,
  index,
  onPick,
}: {
  faces: TypefaceEntry[];
  index: number;
  onPick: (i: number) => void;
}) {
  return (
    <>
      {faces.map((f, i) => (
        <button
          aria-pressed={i === index}
          className="hub-pill"
          key={f.name + f.role}
          onClick={() => onPick(i)}
          type="button"
        >
          {f.name}
        </button>
      ))}
    </>
  );
}

/** A line to type into, in any of the kit's faces, at any weight and size. */
export function TypeTester({
  faces,
  sample,
}: {
  faces: TypefaceEntry[];
  sample: string;
}) {
  const [index, setIndex] = useState(0);
  const [weightAt, setWeightAt] = useState(0);
  const [size, setSize] = useState(SIZE_START);
  const face = faces[index] ?? faces[0];
  if (!face) {
    return null;
  }
  const weights = [
    ...new Set(face.weights.length > 0 ? face.weights : DEFAULT_WEIGHTS),
  ].sort((a, b) => a - b);
  const weight = weights[Math.min(weightAt, weights.length - 1)] ?? 400;
  return (
    <div className="hub-tester">
      <div className="hub-tester__bar">
        <FacePills
          faces={faces}
          index={index}
          onPick={(i) => {
            setIndex(i);
            setWeightAt(0);
          }}
        />
      </div>
      <p
        className="hub-tester__line"
        contentEditable
        spellCheck={false}
        style={{
          fontFamily: familyOf(face),
          fontSize: `${size}px`,
          fontWeight: weight,
        }}
        suppressContentEditableWarning
      >
        {sample}
      </p>
      <div className="hub-tester__controls">
        <label className="hub-range">
          <span className="hub-range__name">Weight</span>
          <input
            max={weights.length - 1}
            min={0}
            onChange={(e) => setWeightAt(Number(e.target.value))}
            step={1}
            type="range"
            value={Math.min(weightAt, weights.length - 1)}
          />
          <span className="hub-range__value">{weight}</span>
        </label>
        <label className="hub-range">
          <span className="hub-range__name">Size</span>
          <input
            max={SIZE_MAX}
            min={SIZE_MIN}
            onChange={(e) => setSize(Number(e.target.value))}
            type="range"
            value={size}
          />
          <span className="hub-range__value">{size}px</span>
        </label>
        <span className="hub-tester__spec">
          {face.name} · {weights[0]}–{weights.at(-1)}
        </span>
      </div>
    </div>
  );
}

const GLYPHS = [
  ["Uppercase", "ABCDEFGHIJKLMNOPQRSTUVWXYZ"],
  ["Lowercase", "abcdefghijklmnopqrstuvwxyz"],
  ["Numerals", "0123456789"],
  ["Punctuation", ".,:;!?‘’“”'\"()[]{}/\\-–—…·&@#*_"],
  ["Symbols", "%+−×÷=<>±°©®™§$€£¥"],
  ["Arrows", "→←↑↓↗"],
] as const;

const HEX_BASE = 16;
const CODE_DIGITS = 4;
const codeOf = (ch: string) =>
  `U+${(ch.codePointAt(0) ?? 0).toString(HEX_BASE).toUpperCase().padStart(CODE_DIGITS, "0")}`;

/** Every glyph in a face; the chosen one large, with its code point. */
export function CharacterSet({ faces }: { faces: TypefaceEntry[] }) {
  const [index, setIndex] = useState(0);
  const [glyph, setGlyph] = useState("A");
  const face = faces[index] ?? faces[0];
  if (!face) {
    return null;
  }
  const family = { fontFamily: familyOf(face) } as CSSProperties;
  return (
    <div className="hub-charset">
      <div className="hub-tester__bar hub-tester__bar--light">
        <FacePills faces={faces} index={index} onPick={setIndex} />
      </div>
      <div className="hub-charset__body">
        <figure className="hub-charset__preview">
          <span className="hub-charset__big" style={family}>
            {glyph}
          </span>
          <figcaption className="hub-charset__meta">
            <span>{codeOf(glyph)}</span>
            <button
              className="guide-btn"
              onClick={() => copyText(glyph)}
              type="button"
            >
              Copy {glyph}
            </button>
          </figcaption>
        </figure>
        <div className="hub-charset__sets">
          {GLYPHS.map(([name, row]) => (
            <div className="hub-glyphs" key={name}>
              <p className="hub-glyphs__name">
                {name} <span>{[...row].length}</span>
              </p>
              <div className="hub-glyphs__grid" style={family}>
                {[...row].map((ch) => (
                  <button
                    aria-pressed={ch === glyph}
                    className="hub-glyph"
                    key={ch}
                    onClick={() => setGlyph(ch)}
                    title={codeOf(ch)}
                    type="button"
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
