import { ChevronDown } from "lucide-react";
import { Segmented } from "../../../components/admin/Segmented";
import { COVER_MODELS, coverCost } from "../../../config/coverModels";
import { printForecast } from "../../../config/coverPrint";
import { SIZES } from "../ImageToolView";
import { StudioSizeField } from "../StudioSizeField";
import { COUNTS } from "./coverSettings";
import { ChoiceList, PromptPop } from "./PromptPop";
import { shortModel, shortSize } from "./promptCopy";
import { Shape, SizePicker } from "./SizePicker";
import { useThemesHere } from "./themes/useThemes";
import type { CoverStudio } from "./useCoverStudio";

interface PillProps {
  studio: CoverStudio;
}

/** A pattern may also be a size typed in, or one of the Studio's others. */
function PatternSize({ studio }: PillProps) {
  const { onPattern, pattern, patternSize } = studio;
  const typed = Number(pattern.w) > 0;
  const index = SIZES.findIndex(
    (s) => s.w === patternSize.w && s.h === patternSize.h
  );
  const sizes = [
    { h: studio.size.h, label: "As picked", w: studio.size.w },
    ...SIZES,
  ];
  const set = (size: { h: number; w: number } | null) =>
    onPattern({ ...pattern, h: size?.h ?? 0, w: size?.w ?? 0 });
  return (
    <StudioSizeField
      custom={typed && index < 0 ? patternSize : null}
      index={typed ? index + 1 : 0}
      label="Any other"
      onCustom={(next) => {
        if (next) {
          set(next);
        }
      }}
      onIndex={(next) => set(next > 0 ? (sizes[next] ?? null) : null)}
      sizes={sizes}
    />
  );
}

/** The model to turn to for a print the picked one draws too small. */
const SHARP_MODEL = COVER_MODELS.find((model) => model.id === "recraft-pro");

/** Says so when a picture will be too small for the print size picked. */
function PrintForecast({ studio }: PillProps) {
  const themes = useThemesHere();
  const { kind, model, onValues, size, values } = studio;
  const check = kind === "pattern" ? null : printForecast(model, size);
  if (!check || check.sharp) {
    return null;
  }
  return (
    <div className="print-note" role="status">
      <p>
        {shortModel(model.label)} draws this at about {check.dots} dots an inch,
        so the picture will look soft in print.
        {themes?.on ? " The words and shapes stay sharp." : ""}
      </p>
      {SHARP_MODEL ? (
        <button
          className="studio__button"
          onClick={() => onValues({ ...values, model: SHARP_MODEL.id })}
          type="button"
        >
          Use {shortModel(SHARP_MODEL.label)}, sharp at any size
        </button>
      ) : null}
    </div>
  );
}

function OutputSettings({ studio }: PillProps) {
  const { count, kind, model, onPattern, onValues, pattern, size, values } =
    studio;
  const isPattern = kind === "pattern";
  const other = isPattern && Number(pattern.w) > 0;
  return (
    <div className={isPattern ? "cover-pop__stack" : "cover-pop__columns"}>
      <div className="cover-pop__stack">
        {isPattern ? null : (
          <section className="cover-pop__part">
            <h3>Model</h3>
            <ChoiceList
              choices={COVER_MODELS.map((one) => ({
                aside: `${coverCost(one, size, 1).replace("about ", "")}${one.unlisted ? "+" : ""}`,
                label: one.label,
                note: one.note,
                value: one.id,
              }))}
              label="Model"
              onPick={(id) => onValues({ ...values, model: id })}
              value={model.id}
            />
          </section>
        )}
        <section className="cover-pop__part">
          <h3>How many</h3>
          <Segmented
            label="How many"
            onChange={(n) => onValues({ ...values, count: Number(n) })}
            options={COUNTS.map((n) => ({
              label: String(n),
              title: n === 1 ? "One" : `${n} different ones`,
              value: String(n),
            }))}
            value={String(count)}
          />
        </section>
      </div>
      <section className="cover-pop__part">
        <h3>Size</h3>
        <PrintForecast studio={studio} />
        <SizePicker
          onPick={(id) => {
            onValues({ ...values, size: id });
            if (isPattern) {
              onPattern({ ...pattern, h: 0, w: 0 });
            }
          }}
          value={other ? "" : size.id}
        />
        {isPattern ? <PatternSize studio={studio} /> : null}
      </section>
    </div>
  );
}

/** Which model draws, how large and how many: what comes out. */
export function OutputPill({ studio }: PillProps) {
  const { count, kind, model, pattern, patternSize, size } = studio;
  const isPattern = kind === "pattern";
  const other = isPattern && Number(pattern.w) > 0;
  const shape = other ? `${patternSize.w}×${patternSize.h}` : shortSize(size);
  const words = isPattern ? shape : `${shortModel(model.label)}, ${shape}`;
  return (
    <PromptPop
      className="prompt__pill"
      label={`Output: ${words}, ${count} at a time`}
      title="Output"
      trigger={
        <>
          <Shape {...(other ? patternSize : size)} />
          <span className="prompt__pill-words">{words}</span>
          <ChevronDown aria-hidden size={14} />
        </>
      }
      wide={!isPattern}
    >
      {() => <OutputSettings studio={studio} />}
    </PromptPop>
  );
}
