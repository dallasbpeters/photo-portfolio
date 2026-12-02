import { type CSSProperties, useState } from "react";
import type { TypefaceEntry } from "../../../config/brandKit.js";
import { parseFontRef } from "../../../config/fontRef.js";
import { OptionSelect } from "../ui/option-select";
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

/** The usual names of the weights. */
const WEIGHT_NAMES: Record<number, string> = {
  100: "Thin",
  200: "Extra light",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "Semibold",
  700: "Bold",
  800: "Extra bold",
  900: "Black",
};

export const weightName = (weight: number): string =>
  WEIGHT_NAMES[weight] ?? String(weight);

const REGULAR = 400;

/** Where in a face's weights Regular is, or the weight nearest it. */
export const nearestRegular = (weights: number[]): number =>
  weights.reduce(
    (best, w, i) =>
      Math.abs(w - REGULAR) < Math.abs((weights[best] ?? 0) - REGULAR)
        ? i
        : best,
    0
  );

/** The sizes the waterfall sets the words at, largest first. */
const WATERFALL = [96, 72, 48, 32, 24, 16] as const;

type TesterMode = "specimen" | "waterfall";

/**
 * The line typed into. It is given its words once, when it appears: given
 * them again on each key, the line would be redrawn and the caret lost.
 */
function SpecimenLine({
  onWords,
  style,
  words,
}: {
  onWords: (words: string) => void;
  style: CSSProperties;
  words: string;
}) {
  return (
    <textarea
      aria-label="Type to try the face"
      className="hub-tester__line hub-tester__pane"
      defaultValue={words}
      onChange={(e) => onWords(e.currentTarget.value)}
      rows={1}
      spellCheck={false}
      style={style}
    />
  );
}

function ModeSwitch({
  mode,
  onMode,
}: {
  mode: TesterMode;
  onMode: (mode: TesterMode) => void;
}) {
  return (
    <fieldset
      aria-label="Show as"
      className="hub-tester__modes"
      style={{ border: 0, margin: 0, minInlineSize: 0 }}
    >
      {(["specimen", "waterfall"] as const).map((m) => (
        <button
          aria-pressed={mode === m}
          className="hub-tester__mode"
          key={m}
          onClick={() => onMode(m)}
          type="button"
        >
          {m === "specimen" ? "Specimen" : "Waterfall"}
        </button>
      ))}
    </fieldset>
  );
}

/**
 * A line to type into, in any of the kit's faces, at any weight and size,
 * laid out as Perplexity's brand hub lays its type tester out: the face
 * and weight named at the left, the menus and the size at the right, then
 * the words. Waterfall shows the same words at six sizes at once.
 */
export function TypeTester({
  faces,
  sample,
}: {
  faces: TypefaceEntry[];
  sample: string;
}) {
  const [index, setIndex] = useState(0);
  const [weightAt, setWeightAt] = useState<number | null>(null);
  const [size, setSize] = useState(SIZE_START);
  const [mode, setMode] = useState<TesterMode>("specimen");
  // What was typed, so the waterfall says it too.
  const [words, setWords] = useState(sample);
  const face = faces[index] ?? faces[0];
  if (!face) {
    return null;
  }
  const weights = [
    ...new Set(face.weights.length > 0 ? face.weights : DEFAULT_WEIGHTS),
  ].sort((a, b) => a - b);
  // Regular, or the weight nearest it, until one is picked.
  const shown = Math.min(
    weightAt ?? nearestRegular(weights),
    weights.length - 1
  );
  const weight = weights[shown] ?? 400;
  const type = { fontFamily: familyOf(face), fontWeight: weight };
  return (
    <div className="hub-tester">
      <div className="hub-tester__head">
        <p className="hub-tester__name">
          {face.name} — {weightName(weight)}
        </p>
        <div className="hub-tester__tools">
          {faces.length > 1 ? (
            <div className="hub-tester__menu">
              <span className="hub-tester__label">Typeface</span>
              <OptionSelect
                aria-label="Typeface"
                onValueChange={(next) => {
                  setIndex(Number(next));
                  setWeightAt(null);
                }}
                options={faces.map((f, i) => ({
                  label: f.name,
                  value: String(i),
                }))}
                size="sm"
                tone="inherit"
                value={String(index)}
                width="fit"
              />
            </div>
          ) : null}
          <div className="hub-tester__menu">
            <span className="hub-tester__label">Weight</span>
            <OptionSelect
              aria-label="Weight"
              onValueChange={(next) => setWeightAt(Number(next))}
              options={weights.map((w, i) => ({
                label: weightName(w),
                value: String(i),
              }))}
              size="sm"
              tone="inherit"
              value={String(shown)}
              width="fit"
            />
          </div>
          <ModeSwitch mode={mode} onMode={setMode} />
          {mode === "specimen" ? (
            <label className="hub-tester__size">
              <span className="hub-tester__label">Size</span>
              <input
                max={SIZE_MAX}
                min={SIZE_MIN}
                onChange={(e) => setSize(Number(e.target.value))}
                type="range"
                value={size}
              />
              <span className="hub-tester__value">{size}px</span>
            </label>
          ) : null}
        </div>
      </div>
      {mode === "specimen" ? (
        <SpecimenLine
          onWords={setWords}
          style={{ ...type, fontSize: `${size}px` }}
          words={words}
        />
      ) : (
        <ol className="hub-tester__fall hub-tester__pane">
          {WATERFALL.map((px) => (
            <li className="hub-tester__step" key={px}>
              <span className="hub-tester__value">{px}px</span>
              <span style={{ ...type, fontSize: `${px}px` }}>
                {words || sample}
              </span>
            </li>
          ))}
        </ol>
      )}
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
