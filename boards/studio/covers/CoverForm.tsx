import { type FormEvent, useId } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Segmented } from "../../../components/admin/Segmented";
import {
  COVER_MODEL_NAME,
  COVER_SIZES,
  COVER_STYLE,
  coverCost,
  MAX_COVER_IDEA,
  MAX_COVER_STYLE,
} from "../../../config/coverScene";
import { ColorWell } from "../../ColorWell";
import { PresetBar } from "../PresetBar";
import { SectionFold } from "../StudioFields";
import type { StudioValues } from "../types";
import { CoverStyleMatch } from "./CoverStyleMatch";
import {
  COLOR_PARTS,
  COUNTS,
  COVER_DEFAULTS,
  COVER_TOOL_ID,
  colorsIn,
  countIn,
  sizeIn,
  styleIn,
} from "./coverSettings";

/** What the box holds: an idea to find a picture for, or the picture itself. */
export type AskKind = "idea" | "scene";

export interface CoverDraft {
  kind: AskKind;
  text: string;
}

const KINDS: { label: string; title: string; value: AskKind }[] = [
  {
    label: "An idea",
    title: "Say what the story is about; the picture is found for you",
    value: "idea",
  },
  {
    label: "The exact scene",
    title: "Describe the picture; it is drawn as written",
    value: "scene",
  },
];

const PLACEHOLDER: Record<AskKind, string> = {
  idea: "What is the story about? e.g. checking a source before you trust it",
  scene:
    "What does the picture show? e.g. a large hand from the left holds a row of glass slides, and a beam of light runs through them",
};

const HEX8 = /^(#[0-9a-f]{6})[0-9a-f]{2}$/i;

const makeLabel = (waiting: number, count: number): string => {
  if (waiting > 0) {
    return `Drawing ${waiting}…`;
  }
  return count === 1 ? "Make a cover" : `Make ${count} covers`;
};

const COUNT_OPTIONS = COUNTS.map((n) => ({
  label: String(n),
  title: n === 1 ? "One picture" : `${n} different pictures`,
  value: String(n),
}));

/** The four colors, each the brand's until another is picked. */
function CoverColorsField({
  onValues,
  palette,
  values,
}: {
  onValues: (values: StudioValues) => void;
  palette: readonly string[];
  values: StudioValues;
}) {
  const colors = colorsIn(values, palette);
  const picked = COLOR_PARTS.some(({ key }) => values[key]);
  return (
    <div className="cover-colors">
      <span className="cover-maker__label">Colors</span>
      <ul className="cover-colors__row">
        {COLOR_PARTS.map(({ key, label }) => (
          <li className="cover-colors__part" key={key}>
            <ColorWell
              alpha={false}
              label={`${label} color`}
              onChange={(next) =>
                onValues({ ...values, [key]: next.replace(HEX8, "$1") })
              }
              value={colors[key]}
            />
            <span>{label}</span>
          </li>
        ))}
      </ul>
      {picked ? (
        <button
          className="cover-maker__quiet"
          onClick={() =>
            onValues({
              ...values,
              accent: "",
              ground: "",
              main: "",
              second: "",
            })
          }
          type="button"
        >
          Back to the brand's
        </button>
      ) : null}
    </div>
  );
}

/** What to make: the idea or scene, the size, how many, and the look. */
export function CoverForm({
  draft,
  matchUrl,
  onDraft,
  onMatch,
  onSubmit,
  onValues,
  palette,
  values,
  waiting,
}: {
  draft: CoverDraft;
  matchUrl: string | null;
  onDraft: (draft: CoverDraft) => void;
  onMatch: (url: string | null) => void;
  onSubmit: () => void;
  onValues: (values: StudioValues) => void;
  palette: readonly string[];
  values: StudioValues;
  waiting: number;
}) {
  const id = useId();
  const size = sizeIn(values);
  const count = countIn(values);
  const style = styleIn(values);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <form className="cover-maker__form" onSubmit={submit}>
      <div className="cover-maker__field">
        <label className="cover-maker__label" htmlFor={`${id}-ask`}>
          Draw from
        </label>
        <Segmented
          label="Draw from"
          onChange={(kind) => onDraft({ ...draft, kind })}
          options={KINDS}
          value={draft.kind}
        />
        <textarea
          className="studio__input studio__input--lines cover-maker__ask"
          id={`${id}-ask`}
          maxLength={MAX_COVER_IDEA}
          onChange={(e) => onDraft({ ...draft, text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              onSubmit();
            }
          }}
          placeholder={PLACEHOLDER[draft.kind]}
          rows={5}
          value={draft.text}
        />
      </div>

      <div className="cover-maker__pair">
        <div className="cover-maker__field">
          <span className="cover-maker__label">Size</span>
          <Select
            items={COVER_SIZES.map((s) => ({ label: s.label, value: s.id }))}
            onValueChange={(next) => {
              if (next !== null) {
                onValues({ ...values, size: next });
              }
            }}
            value={size.id}
          >
            <SelectTrigger aria-label="Size" size="sm" tone="board">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COVER_SIZES.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="cover-maker__field">
          <span className="cover-maker__label">How many</span>
          <Segmented
            label="How many"
            onChange={(next) => onValues({ ...values, count: Number(next) })}
            options={COUNT_OPTIONS}
            value={String(count)}
          />
        </div>
      </div>

      <CoverColorsField onValues={onValues} palette={palette} values={values} />

      <div className="cover-maker__go">
        <button
          className="studio__button studio__button--primary"
          disabled={waiting > 0 || !draft.text.trim()}
          type="submit"
        >
          {makeLabel(waiting, count)}
        </button>
        <p className="cover-maker__cost">
          {waiting > 0
            ? "Each takes a minute or two. Keep this tab open."
            : `Costs ${coverCost(size, count, Boolean(matchUrl))} on fal.`}
        </p>
      </div>

      <div className="cover-maker__more">
        <SectionFold
          enabled
          onEnable={() => undefined}
          section={{
            id: "match",
            open: Boolean(matchUrl),
            title: "Match a picture",
          }}
        >
          <CoverStyleMatch onPick={onMatch} url={matchUrl} />
        </SectionFold>
        <SectionFold
          enabled
          onEnable={() => undefined}
          section={{
            blurb: `How every cover is drawn, in words for the model (${COVER_MODEL_NAME}). It replaces the brand kit's artwork rules here.`,
            id: "style",
            title: "The style",
          }}
        >
          <textarea
            aria-label="The style"
            className="studio__input studio__input--lines"
            maxLength={MAX_COVER_STYLE}
            onChange={(e) => onValues({ ...values, style: e.target.value })}
            rows={7}
            value={style}
          />
          {style === COVER_STYLE ? null : (
            <button
              className="cover-maker__quiet"
              onClick={() => onValues({ ...values, style: COVER_STYLE })}
              type="button"
            >
              Back to the original style
            </button>
          )}
          <PresetBar
            defaults={COVER_DEFAULTS}
            onLoad={onValues}
            tool={COVER_TOOL_ID}
            values={values}
          />
        </SectionFold>
      </div>
    </form>
  );
}
