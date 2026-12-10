import type { StudioParam, StudioValues } from "./types";

/**
 * The settings with one changed. A setting that `clears` others empties
 * them when it is given a value, so two ways of picking the same thing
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
  const given = value !== "" && value !== false;
  const clears = params.find((p) => p.key === key)?.clears ?? [];
  if (given) {
    for (const other of clears) {
      next[other] = "";
    }
  }
  return next;
};
