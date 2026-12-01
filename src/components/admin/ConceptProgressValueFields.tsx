import { PROGRESS_LIMITS } from "../../../config/conceptKinds.js";
import {
  COUNT_LIMITS,
  type CountFormat,
  type ProgressCount,
} from "../../../config/conceptProgress.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Input } from "../ui/input";
import { ConceptField, ConceptSelect, NumberField } from "./ConceptControls";

const MODES = [
  { label: "Percent", value: "percent" },
  { label: "Count", value: "count" },
];

const FORMATS: { label: string; value: CountFormat }[] = [
  { label: "3 / 5", value: "slash" },
  { label: "3 of 5", value: "of" },
];

/**
 * How far along a progress bar is: a percent, or a count of items ("3 of 5
 * findings"), which fills by current ÷ total.
 */
export function ConceptProgressValueFields({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  const count = element.progressCount;
  const set = (patch: Partial<ProgressCount>) => {
    const next = { current: 0, total: 5, ...count, ...patch };
    onChange({
      progressCount: { ...next, current: Math.min(next.current, next.total) },
    });
  };
  return (
    <>
      <ConceptField label="Measure" wide>
        <ConceptSelect
          label="Percent or count"
          onChange={(mode) =>
            onChange({
              progressCount:
                mode === "count"
                  ? {
                      current: Math.round(((element.progress ?? 60) / 100) * 5),
                      total: 5,
                    }
                  : undefined,
            })
          }
          options={MODES}
          value={count ? "count" : "percent"}
        />
      </ConceptField>
      {count ? (
        <>
          <NumberField
            label="Current"
            max={count.total}
            min={0}
            onChange={(current) => set({ current })}
            value={count.current}
          />
          <NumberField
            label="Total"
            max={COUNT_LIMITS.total[1]}
            min={COUNT_LIMITS.total[0]}
            onChange={(total) => set({ total })}
            value={count.total}
          />
          <ConceptField label="Shown as">
            <ConceptSelect
              label="Count format"
              onChange={(format) => set({ format: format as CountFormat })}
              options={FORMATS}
              value={count.format ?? "slash"}
            />
          </ConceptField>
          <ConceptField label="Unit">
            <Input
              aria-label="Words after the count"
              onChange={(event) =>
                set({ unit: event.target.value.slice(0, 40) || undefined })
              }
              placeholder="findings"
              size="sm"
              value={count.unit ?? ""}
            />
          </ConceptField>
        </>
      ) : (
        <NumberField
          label="Value %"
          max={PROGRESS_LIMITS.progress[1]}
          min={PROGRESS_LIMITS.progress[0]}
          onChange={(progress) => onChange({ progress })}
          value={element.progress ?? 60}
        />
      )}
    </>
  );
}
