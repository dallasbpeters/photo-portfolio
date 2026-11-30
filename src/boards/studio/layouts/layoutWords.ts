import type { StudioValues } from "../types";

/**
 * The words go with the post. Switching layouts keeps every line the last
 * layout showed: what was typed, or the brand's words or sample it stood in
 * with, which are written into the field so the next layout cannot swap
 * them for its own. A line the last layout left empty stays empty for the
 * next layout to fill. The handle is the brand's and is left alone.
 */

const WORDS = ["kicker", "headline", "body", "cta"] as const;

/** Words put away by layout before they were carried (an older recipe). */
const KEPT = "copy:";

const text = (value: unknown): string =>
  typeof value === "string" ? value : "";

export const keepLayoutWords = (
  before: StudioValues,
  after: StudioValues,
  /** The words each line shows for these settings, typed or stood in. */
  shown?: (v: StudioValues) => Partial<Record<string, string>>
): StudioValues => {
  const from = String(before.layout ?? "");
  const to = String(after.layout ?? "");
  if (!(from && to) || from === to) {
    return after;
  }
  const showing = shown?.(before) ?? {};
  const next: StudioValues = Object.fromEntries(
    Object.entries(after).filter(([key]) => !key.startsWith(KEPT))
  );
  for (const key of WORDS) {
    const was = text(before[key]);
    const given = text(after[key]);
    // Words the change itself brings (a saved preset) win.
    if (given && given !== was) {
      next[key] = given;
      continue;
    }
    next[key] = was || text(showing[key]);
  }
  return next;
};
