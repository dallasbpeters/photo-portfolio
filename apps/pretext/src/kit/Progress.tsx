import type { ComponentPropsWithoutRef, ReactNode } from "react";
import "./Progress.css";

/** Every progress variant the brand-kit doc has. */
export const PROGRESS_VARIANTS = ["primary"] as const;
export type ProgressVariant = (typeof PROGRESS_VARIANTS)[number];

export interface ProgressProps
  extends Omit<ComponentPropsWithoutRef<"div">, "children"> {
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

/** Progress bar from the brand kit: label row above a 4px track. */
export function Progress({
  className,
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
  const readout = valueText ?? (known ? `${percent}%` : null);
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
