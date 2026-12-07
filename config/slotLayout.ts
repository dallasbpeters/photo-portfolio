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
/** The most columns an even grid spreads its items over. */
const MAX_EVEN_COLUMNS = 5;

/**
 * The most columns a grid of `count` items should have so its rows come out
 * full: the largest count up to five that divides it (six items in rows of
 * three, not four and two). None for a count no such number divides.
 */
export const evenColumns = (count: number): number | null => {
  for (let d = Math.min(MAX_EVEN_COLUMNS, count); d >= 2; d -= 1) {
    if (count % d === 0) {
      return d;
    }
  }
  return null;
};

/**
 * A grid's columns. With a least column width, as many as fit, but no more
 * than keeps the rows full (evenColumns): a column is then at least that
 * share of the row. Items placed in cells by hand keep the plain grid.
 */
export const gridColumns = (slot: ConceptSlot): string => {
  if (!slot.columnMin) {
    // Widths set column by column; each can shrink, so none overflows.
    return slot.columnWidths
      ? slot.columnWidths
          .split(" ")
          .map((w) => (w.endsWith("fr") ? `minmax(0, ${w})` : w))
          .join(" ")
      : `repeat(${slot.columns ?? SLOT_DEFAULTS.columns}, minmax(0, 1fr))`;
  }
  const placed = slot.elements.some((element) => element.gridPlacement);
  const even = placed ? null : evenColumns(slot.elements.length);
  const gap = slot.gap ?? SLOT_DEFAULTS.gap;
  const least = even
    ? `max(${slot.columnMin}px, calc((100% - ${(even - 1) * gap}px) / ${even}))`
    : `${slot.columnMin}px`;
  return `repeat(auto-fill, minmax(min(${least}, 100%), 1fr))`;
};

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
