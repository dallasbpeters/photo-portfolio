import {
  ChevronDown,
  LayoutGrid,
  Lightbulb,
  PenLine,
  Plus,
  X,
} from "lucide-react";
import { useState } from "react";
<<<<<<< HEAD
import { MAX_COVER_REFERENCES } from "../../../config/coverModels";
import { COVER_STYLE, MAX_COVER_STYLE } from "../../../config/coverScene";
=======
import { Segmented } from "../../../components/admin/Segmented";
import {
  COVER_MODELS,
  coverCost,
  MAX_COVER_REFERENCES,
} from "../../../config/coverModels";
import {
  COVER_SIZES,
  COVER_STYLE,
  MAX_COVER_STYLE,
} from "../../../config/coverScene";
>>>>>>> origin/main
import { useActiveBrand } from "../../brand/ActiveBrand";
import { coverPatternTool } from "../generators/coverPattern";
import { PresetBar } from "../PresetBar";
import { StudioBrandPick } from "../StudioBrandPick";
import { StudioControls } from "../StudioControls";
import type { CoverKind } from "./barMemory";
import { CoverColorsField } from "./CoverColorsField";
import {
  brandColorsIn,
  COVER_DEFAULTS,
  COVER_TOOL_ID,
  colorsIn,
  styleWrittenIn,
} from "./coverSettings";
import { type Choice, ChoiceList, PromptPop } from "./PromptPop";
import { type CoverStudio, PATTERN_DEFAULTS } from "./useCoverStudio";

/**
 * The three controls around the prompt. In the box, what it starts from.
 * Under it, two pills: how a cover looks (the brand, references and style),
 * and what comes out (the model, size and number).
 */

interface PillProps {
  studio: CoverStudio;
}

const KINDS: readonly (Choice<CoverKind> & { short: string })[] = [
  {
    glyph: <PenLine aria-hidden size={16} />,
    label: "An exact scene",
    note: "Describe the picture. It is drawn as written.",
    short: "Exact scene",
    value: "scene",
  },
  {
    glyph: <Lightbulb aria-hidden size={16} />,
    label: "An idea",
    note: "Say what the story is about. The picture is found for you.",
    short: "From an idea",
    value: "idea",
  },
  {
    aside: "Free",
    glyph: <LayoutGrid aria-hidden size={16} />,
    label: "A pattern",
    note: "Paper, lines, grids, rings and more, drawn here at once.",
    short: "Pattern",
    value: "pattern",
  },
];

const IDEAS = [
  "Checking a source before you trust it",
  "Two teams handing work over",
  "A small change with a big effect",
];

/** What the words are, and a few ideas to start from. */
export function StartPill({ studio }: PillProps) {
  const now = KINDS.find((k) => k.value === studio.kind) ?? KINDS[0];
  return (
    <PromptPop
      className="prompt__start"
      label={`Start from: ${now?.label ?? ""}`}
      title="Start from"
      trigger={
        <>
          {now?.short}
          <ChevronDown aria-hidden size={14} />
        </>
      }
    >
      {(close) => (
        <>
          <ChoiceList
            choices={studio.patterns ? KINDS : KINDS.slice(0, 2)}
            label="Start from"
            onPick={(kind) => {
              studio.setKind(kind);
              close();
            }}
            value={studio.kind}
          />
          <section className="cover-pop__part cover-pop__more">
            <h3>Try one of these</h3>
            <ul className="cover-choices">
              {IDEAS.map((idea) => (
                <li key={idea}>
                  <button
                    className="cover-choice"
                    onClick={() => {
                      studio.onText(idea);
                      studio.setKind("idea");
                      close();
                    }}
                    type="button"
                  >
                    {idea}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </PromptPop>
  );
}

const ofType = (...types: string[]) =>
  coverPatternTool.params.filter((p) => types.includes(p.type));
const PATTERN_COLORS = ofType("color");
// The type is picked from the pictures in the prompt.
const PATTERN_LAYOUT = ofType("range", "select").filter(
  (p) => p.key !== "type"
);

function PatternControls({
  params,
  studio,
}: PillProps & { params: typeof PATTERN_COLORS }) {
  const { onPattern, pattern, patternPalette } = studio;
  return (
    <StudioControls
      image={null}
      onChange={(key, value) => onPattern({ ...pattern, [key]: value })}
      onImage={() => undefined}
      palette={patternPalette}
      params={params}
      values={pattern}
    />
  );
}

/** The references in use, and the way to add one. */
function References({ onOpen, studio }: PillProps & { onOpen: () => void }) {
  const { model, references, setReferences } = studio;
  if (model.references === "none") {
    return (
      <p className="cover-maker__label">
        {model.label} takes no reference pictures.
        {references.length > 0 ? " Yours are kept for another model." : ""}
      </p>
    );
  }
  return (
    <ul className="look-refs">
      {references.map((reference) => (
        <li className="look-refs__one" key={reference.url}>
          <button
            className="look-refs__open"
            onClick={onOpen}
            title="Change how it is used"
            type="button"
          >
            <img alt="" height={56} src={reference.url} width={80} />
            <span>
              {reference.use === "subject" && model.references === "any"
                ? "Put it in"
                : "Draw like it"}
            </span>
          </button>
          <button
            aria-label="Take this reference off"
            className="look-refs__off"
            onClick={() =>
              setReferences(references.filter((r) => r.url !== reference.url))
            }
            type="button"
          >
            <X aria-hidden size={12} />
          </button>
        </li>
      ))}
      {references.length < MAX_COVER_REFERENCES ? (
        <li className="look-refs__one">
          <button className="look-refs__add" onClick={onOpen} type="button">
            <Plus aria-hidden size={18} />
            <span>Add</span>
          </button>
        </li>
      ) : null}
    </ul>
  );
}

function Style({ studio }: PillProps) {
  const { onValues, values } = studio;
  // No words kept means the usual ones, which an emptied box must not show:
  // it would fill up again under the person who is about to type.
  const [emptied, setEmptied] = useState(false);
  const written = styleWrittenIn(values);
  const style = written || (emptied ? "" : COVER_STYLE);
  return (
    <section className="cover-pop__part">
      <h3>Style</h3>
      <textarea
        aria-label="The style, in words for the model"
        className="studio__input studio__input--lines cover-pop__style"
        maxLength={MAX_COVER_STYLE}
        onChange={(e) => {
          setEmptied(e.target.value === "");
          onValues({ ...values, style: e.target.value });
        }}
        placeholder="Left empty, covers are drawn in the usual style"
        rows={7}
        value={style}
      />
      {style === COVER_STYLE ? null : (
        <button
          className="cover-maker__quiet"
          onClick={() => {
            setEmptied(false);
            onValues({ ...values, style: "" });
          }}
          type="button"
        >
          Back to the usual style
        </button>
      )}
      <PresetBar
        defaults={COVER_DEFAULTS}
        onLoad={onValues}
        tool={COVER_TOOL_ID}
        values={values}
      />
    </section>
  );
}

/** Everything about how it looks, for what is being made. */
function LookSettings({
  onReferences,
  studio,
}: PillProps & { onReferences: () => void }) {
  const { changing, kind, onPattern, onValues, palette, pattern, values } =
    studio;
  const isPattern = kind === "pattern" && !changing;
  const colors = (
    <section className="cover-pop__part">
      <h3>Brand and colors</h3>
      <StudioBrandPick />
      {isPattern ? (
        <PatternControls params={PATTERN_COLORS} studio={studio} />
      ) : (
        <CoverColorsField
          onValues={onValues}
          palette={palette}
          values={values}
        />
      )}
    </section>
  );
  if (changing) {
    return colors;
  }
  return (
    <div className="cover-pop__columns">
      {colors}
      {isPattern ? (
        <section className="cover-pop__part">
          <h3>Ground and size</h3>
          <PatternControls params={PATTERN_LAYOUT} studio={studio} />
          <PresetBar
            defaults={PATTERN_DEFAULTS}
            onLoad={onPattern}
            tool={coverPatternTool.id}
            values={pattern}
          />
        </section>
      ) : (
        <div className="cover-pop__stack">
          <section className="cover-pop__part">
            <h3>Reference pictures</h3>
            <References onOpen={onReferences} studio={studio} />
          </section>
          <Style studio={studio} />
        </div>
      )}
    </div>
  );
}

/** The four colors in use, overlapped. */
const shownColors = (studio: CoverStudio): string[] => {
  const { kind, palette, pattern, patternPalette, values } = studio;
  if (kind === "pattern") {
    return PATTERN_COLORS.slice(0, 4).map((p) =>
      String(
        pattern[p.key] ||
          (p.type === "color" && p.auto?.(pattern, patternPalette)) ||
          "#000000"
      )
    );
  }
  const cover = colorsIn(values, brandColorsIn(values, palette));
  return [cover.main, cover.second, cover.accent, cover.ground];
};

export function LookPill({
  onReferences,
  studio,
}: PillProps & { onReferences: () => void }) {
  const { changing, kind, model, references } = studio;
  const brand = useActiveBrand()?.kit?.name ?? "No brand";
  const pictures =
    kind === "pattern" || changing || model.references === "none"
      ? []
      : references;
  const also =
    pictures.length > 0
      ? `, ${pictures.length} ${pictures.length === 1 ? "reference" : "references"}`
      : "";
  return (
    <PromptPop
      className="prompt__pill"
      label={`Look: ${brand}${also}`}
      title="Look"
      trigger={
        <>
          <span aria-hidden className="pill-stack">
            {shownColors(studio).map((color, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: two parts may share a color, so only its place tells them apart
              <span key={i} style={{ background: color }} />
            ))}
          </span>
          {pictures.length > 0 ? (
            <span className="pill-stack pill-stack--pictures">
              {pictures.map((r) => (
                <img alt="" height={28} key={r.url} src={r.url} width={28} />
              ))}
            </span>
          ) : null}
          <span className="prompt__pill-words">{brand}</span>
          <ChevronDown aria-hidden size={14} />
        </>
      }
      wide={!changing}
    >
      {(close) => (
        <LookSettings
          onReferences={() => {
            close();
            onReferences();
          }}
          studio={studio}
        />
      )}
    </PromptPop>
  );
}
