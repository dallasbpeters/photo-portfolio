import type { ComponentPropsWithoutRef, ReactNode } from "react";
import "./Progress.css";

/** Every progress variant the brand-kit doc has. */
export const PROGRESS_VARIANTS = ["primary"] as const;
export type ProgressVariant = (typeof PROGRESS_VARIANTS)[number];

/**
 * A bar that counts items instead of a percent, as the kit's progress
 * "Count" measure: "3 / 5" (slash) or "3 of 5", with optional words after.
 */
export interface ProgressCount {
  format?: "of" | "slash";
  unit?: string;
}

export interface ProgressProps
  extends Omit<ComponentPropsWithoutRef<"div">, "children"> {
  /** Show "value / max" (a count) instead of a percent. */
  count?: boolean | ProgressCount;
  /** Hide the label row; the bar keeps `label` as its accessible name. */
  hideLabel?: boolean;
  /** Accessible name, also shown above the bar unless `hideLabel`. */
  label: string;
  max?: number;
  /** Omit for an indeterminate bar (no fill, no value read out). */
  value?: number;
  /** Replace the "60%" readout. */
  valueText?: ReactNode;
  variant?: ProgressVariant;
}

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max);
}

function countText(
  value: number,
  max: number,
  count: true | ProgressCount | undefined,
  format?: "of" | "slash"
): string {
  const options = typeof count === "object" ? count : {};
  const now = clamp(value, max);
  const joined =
    (format ?? options.format) === "of"
      ? `${now} of ${max}`
      : `${now} / ${max}`;
  return options.unit ? `${joined} ${options.unit}` : joined;
}

/** Progress bar from the brand kit: label row above a 4px track. */
export function Progress({
  className,
  count,
  hideLabel = false,
  label,
  max = 100,
  value,
  valueText,
  variant = "primary",
  ...rest
}: ProgressProps) {
  const known = value !== undefined;
  const safeMax = max > 0 ? max : 100;
  const percent = known
    ? Math.round((clamp(value, safeMax) / safeMax) * 100)
    : 0;
  const counted = known && count ? countText(value, safeMax, count) : null;
  const readout = valueText ?? counted ?? (known ? `${percent}%` : null);
  return (
    <div
      {...rest}
      className={["progress", `progress--${variant}`, className]
        .filter(Boolean)
        .join(" ")}
    >
      {hideLabel ? null : (
        <span className="progress__label">
          <span>{label}</span>
          {readout === null ? null : (
            <span className="progress__value">{readout}</span>
          )}
        </span>
      )}
      <span
        aria-label={label}
        aria-valuemax={safeMax}
        aria-valuemin={0}
        aria-valuenow={known ? clamp(value, safeMax) : undefined}
        aria-valuetext={
          known && count ? countText(value, safeMax, count, "of") : undefined
        }
        className="progress__track"
        role="progressbar"
      >
        <span
          className="progress__fill"
          style={{ inlineSize: `${percent}%` }}
        />
      </span>
    </div>
  );
}
