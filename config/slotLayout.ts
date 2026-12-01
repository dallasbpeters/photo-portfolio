import { type ConceptSlot, SLOT_DEFAULTS } from "./conceptSlots.js";

/**
 * How a slot or group lays out, as CSS values, shared by the builder's view
 * and the code export so both read a stack or grid the same way.
 */

export const SLOT_JUSTIFY_CSS = {
  around: "space-around",
  between: "space-between",
  center: "center",
  end: "flex-end",
  evenly: "space-evenly",
  start: "flex-start",
} as const;

/** Padding, each side its own value or the axis value behind it. */
export const slotPadding = (slot: ConceptSlot): string => {
  const y = slot.paddingY ?? SLOT_DEFAULTS.paddingY;
  const x = slot.paddingX ?? SLOT_DEFAULTS.paddingX;
  return [
    slot.paddingTop ?? y,
    slot.paddingRight ?? x,
    slot.paddingBottom ?? y,
    slot.paddingLeft ?? x,
  ]
    .map((side) => `${side}px`)
    .join(" ");
};

/** A grid's columns: a set count, or as many as fit at a minimum width. */
export const gridColumns = (slot: ConceptSlot): string =>
  slot.columnMin
    ? `repeat(auto-fill, minmax(min(${slot.columnMin}px, 100%), 1fr))`
    : `repeat(${slot.columns ?? SLOT_DEFAULTS.columns}, minmax(0, 1fr))`;

/** A grid's rows: set out ahead, or added as needed; fixed height or fitted. */
export const gridRows = (
  slot: ConceptSlot
): { gridAutoRows?: string; gridTemplateRows?: string } => {
  const height = slot.rowHeight ? `${slot.rowHeight}px` : undefined;
  return {
    ...(height ? { gridAutoRows: height } : {}),
    ...(slot.rows
      ? { gridTemplateRows: `repeat(${slot.rows}, ${height ?? "auto"})` }
      : {}),
  };
};

/** The gap: one value, or rows and columns apart when the rows differ. */
export const slotGap = (slot: ConceptSlot): string => {
  const gap = slot.gap ?? SLOT_DEFAULTS.gap;
  return slot.rowGap === undefined || slot.rowGap === gap
    ? `${gap}px`
    : `${slot.rowGap}px ${gap}px`;
};
