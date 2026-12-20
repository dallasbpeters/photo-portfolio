import type { StudioParam, StudioValues } from "./types";

/**
 * The settings with one changed. A setting that `clears` others empties
 * them whenever it changes, so two ways of picking the same thing
 * (Logo Type's shape from another tool, or an SVG) never both stand, with
 * the older one still drawn over the newer.
 */
export const setValue = (
  params: StudioParam[],
  values: StudioValues,
  key: string,
  value: boolean | number | string
): StudioValues => {
  const next: StudioValues = { ...values, [key]: value };
  // Given or emptied alike: a new pick replaces the other way's, and
  // None (emptied) means no shape at all, not "the other one, still".
  for (const other of params.find((p) => p.key === key)?.clears ?? []) {
    next[other] = "";
  }
  return next;
};
