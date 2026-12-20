import type { StudioParam, StudioValues } from "../types";

/**
 * Picking a layout starts it fresh: its arrangement back to its defaults,
 * so the layout looks exactly as it was designed, not as the last one was
 * tuned (a type size, a text position, a decoration carried across). The
 * person's pictures, handle, colors and faces stay. Only a pick that changed the
 * layout and nothing else resets: a saved preset or recipe changes more,
 * and keeps what it brings.
 */

/**
 * What a fresh layout keeps: the person's pictures and handle, and the look
 * they chose for the brand (colors and type), so every layout is in the
 * same colors and faces; only its own arrangement starts over.
 */
const KEEPS = new Set([
  "layout",
  "picture",
  "photos",
  "handle",
  // The look: colors.
  "theme",
  "groundColor",
  "inkColor",
  "accentColor",
  "bgColor",
  "headColor",
  "kickerColor",
  "bodyColor",
  "buttonColor",
  "buttonInkColor",
  "decorColor",
  // The look: type.
  "headFont",
  "headWeight",
  "headCase",
  "bodyFont",
]);

const same = (a: unknown, b: unknown) =>
  (a ?? "") === (b ?? "") || JSON.stringify(a) === JSON.stringify(b);

/** Only the layout changed, as when one is picked from the menu. */
export const onlyLayoutPicked = (
  before: StudioValues,
  after: StudioValues
): boolean => {
  if (!(before.layout && after.layout) || before.layout === after.layout) {
    return false;
  }
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const key of keys) {
    if (key !== "layout" && !same(before[key], after[key])) {
      return false;
    }
  }
  return true;
};

const fresh = (p: StudioParam): StudioValues[string] => {
  if (p.type === "seed") {
    return 1;
  }
  if (p.type === "image") {
    return null;
  }
  return "default" in p ? (p.default as StudioValues[string]) : "";
};

/** The settings with everything but the kept ones at their defaults. */
export const freshLayout = (
  params: StudioParam[],
  after: StudioValues
): StudioValues => {
  const next: StudioValues = { ...after };
  for (const p of params) {
    if (!KEEPS.has(p.key)) {
      next[p.key] = fresh(p);
    }
  }
  return next;
};
