import type { StudioValues } from "../types";

/**
 * Each layout keeps its own words. The words for a quote are no use on an
 * event post or a price offer, so switching layouts puts the words away
 * under the layout they were written for and brings back the new layout's
 * own (or leaves them empty, for the brand's words or the layout's sample).
 * The handle stays: it is the brand's, whatever the layout.
 */

const WORDS = ["kicker", "headline", "body", "cta"] as const;
const KEPT = "copy:";

const wordsOf = (v: StudioValues): Record<string, string> =>
  Object.fromEntries(
    WORDS.map((key) => [key, typeof v[key] === "string" ? String(v[key]) : ""])
  );

const parse = (raw: unknown): Record<string, string> => {
  if (typeof raw !== "string") {
    return {};
  }
  try {
    const out = JSON.parse(raw) as unknown;
    return out && typeof out === "object"
      ? (out as Record<string, string>)
      : {};
  } catch {
    return {};
  }
};

export const keepLayoutWords = (
  before: StudioValues,
  after: StudioValues
): StudioValues => {
  const from = String(before.layout ?? "");
  const to = String(after.layout ?? "");
  if (!(from && to) || from === to) {
    return after;
  }
  // The words put away for every layout so far, the ones being left included.
  const kept = Object.fromEntries(
    Object.entries(before).filter(([key]) => key.startsWith(KEPT))
  );
  const was = wordsOf(before);
  const back = parse(kept[`${KEPT}${to}`] ?? after[`${KEPT}${to}`]);
  const next: StudioValues = {
    ...kept,
    ...after,
    [`${KEPT}${from}`]: JSON.stringify(was),
  };
  for (const key of WORDS) {
    const given = typeof after[key] === "string" ? String(after[key]) : "";
    // Words the change itself brings (a saved preset) win; otherwise the
    // layout's own words come back, or none.
    next[key] = given && given !== was[key] ? given : (back[key] ?? "");
  }
  return next;
};
