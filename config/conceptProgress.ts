/**
 * A progress bar counts either a percentage (60%) or items ("3 of 5
 * findings"). A count bar fills by current ÷ total and says the count, to the
 * eye and to a screen reader. Without a count the bar is a percentage, as
 * every bar was before counts existed.
 */
export const COUNT_FORMATS = ["slash", "of"] as const;
export type CountFormat = (typeof COUNT_FORMATS)[number];

export interface ProgressCount {
  current: number;
  /** "3 / 5" (slash, the default) or "3 of 5". */
  format?: CountFormat;
  total: number;
  /** Words after the count: "findings" gives "3 of 5 findings". */
  unit?: string;
}

export const COUNT_LIMITS = { total: [1, 9999] } as const;

const whole = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;

export const cleanProgressCount = (
  value: unknown
): ProgressCount | undefined => {
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const raw = value as Record<string, unknown>;
  const total = whole(raw.total, ...COUNT_LIMITS.total, 5);
  const unit = typeof raw.unit === "string" ? raw.unit.trim().slice(0, 40) : "";
  return {
    current: whole(raw.current, 0, total, 0),
    ...(COUNT_FORMATS.includes(raw.format as CountFormat) &&
    raw.format !== "slash"
      ? { format: raw.format as CountFormat }
      : {}),
    total,
    ...(unit ? { unit } : {}),
  };
};

interface Progressed {
  progress?: number;
  progressCount?: ProgressCount;
}

/** How full the bar is, 0–100. */
export const progressPercent = (el: Progressed): number => {
  const count = el.progressCount;
  if (count) {
    return (Math.min(count.current, count.total) / count.total) * 100;
  }
  return Math.min(100, Math.max(0, el.progress ?? 60));
};

/** What the bar says beside its label: "60%", "3 / 5" or "3 of 5 findings". */
export const progressValueText = (el: Progressed): string => {
  const count = el.progressCount;
  if (!count) {
    return `${Math.round(progressPercent(el))}%`;
  }
  const joined =
    count.format === "of"
      ? `${count.current} of ${count.total}`
      : `${count.current} / ${count.total}`;
  return count.unit ? `${joined} ${count.unit}` : joined;
};

/** The progressbar's ARIA values: a count reads "3 of 5", not a percent. */
export const progressAria = (
  el: Progressed
): { max: number; now: number; text: string } => {
  const count = el.progressCount;
  if (!count) {
    const now = Math.round(progressPercent(el));
    return { max: 100, now, text: `${now}%` };
  }
  return {
    max: count.total,
    now: count.current,
    text: `${count.current} of ${count.total}${count.unit ? ` ${count.unit}` : ""}`,
  };
};
