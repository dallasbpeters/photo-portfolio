import type { ComponentProps, CSSProperties, ReactNode } from "react";
import {
  progressAria,
  progressPercent,
  progressValueText,
} from "../../../config/conceptProgress.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import "./ConceptProgressPreview.css";

/**
 * A bare bar: the track and its fill. A progress element draws one under its
 * label; a table's Progress cell draws one on its own.
 */
export function ProgressBar({
  color,
  height,
  label,
  radius,
  track,
  value,
  aria,
}: {
  color: string;
  height: number;
  label: string;
  radius: number;
  track: string;
  value: number;
  /** A count bar's values ("3 of 5"); without, the value is a percent. */
  aria?: { max: number; now: number; text: string };
}) {
  return (
    <span
      aria-label={label}
      aria-valuemax={aria?.max ?? 100}
      aria-valuemin={0}
      aria-valuenow={aria?.now ?? value}
      aria-valuetext={aria?.text}
      className="concept-progress__track"
      role="progressbar"
      style={
        {
          "--progress-color": color,
          "--progress-height": `${height}px`,
          "--progress-radius": `${radius}px`,
          "--progress-track": track,
          "--progress-value": `${value}%`,
        } as CSSProperties
      }
    >
      <span className="concept-progress__fill" />
    </span>
  );
}

/**
 * A progress element: its label and percentage over the bar. The element's
 * fill color is the track, so the box around them stays clear.
 */
export function ConceptProgressPreview({
  element,
  style,
}: {
  element: ReviewConceptElement;
  style: CSSProperties;
}) {
  const value = progressPercent(element);
  return (
    <ProgressIndicator
      bar={{
        aria: progressAria(element),
        color: element.accentColor ?? element.color,
        height: element.barHeight ?? 8,
        label: element.text || "Progress",
        radius: element.radius,
        track: element.background,
        value,
      }}
      label={element.text}
      showValue={element.showValue !== false}
      style={style}
      valueText={progressValueText(element)}
    />
  );
}

export function ProgressIndicator({
  style,
  label,
  showValue,
  bar,
  table = false,
  valueText,
}: {
  style: CSSProperties;
  label: ReactNode;
  showValue: boolean;
  bar: ComponentProps<typeof ProgressBar>;
  table?: boolean;
  /** What shows beside the label; a percent of the bar unless set. */
  valueText?: string;
}) {
  return (
    <div
      className={
        table ? "concept-progress concept-table__progress" : "concept-progress"
      }
      style={{ ...style, background: "transparent", borderRadius: 0 }}
    >
      {label || showValue ? (
        <span className="concept-progress__label">
          <span>{label}</span>
          {showValue ? (
            <small>{valueText ?? `${Math.round(bar.value)}%`}</small>
          ) : null}
        </span>
      ) : null}
      <ProgressBar {...bar} />
    </div>
  );
}
