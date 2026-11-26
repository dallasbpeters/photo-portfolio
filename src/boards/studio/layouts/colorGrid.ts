import type { Box } from "./guideParts";

/**
 * Where each swatch goes, the way a CSS grid places items: `cols` equal
 * columns with `gap` between them, each swatch taking its span of columns,
 * in order, onto the next row when it doesn't fit. Every row is the same
 * height. A row left short (the last, or one a wide swatch pushed on) is
 * widened to close it, so the block always ends square at the right.
 */

/** Spans as typed: numbers by position, "2 1 1 2" or "2,1,1,2". */
const SEPARATORS = /[\s,]+/;

export const spansOf = (typed: unknown, n: number, cols: number): number[] => {
  const asked = String(typed ?? "")
    .split(SEPARATORS)
    .filter(Boolean)
    .map((s) => Math.round(Number(s)));
  return Array.from({ length: n }, (_, i) => {
    const span = asked[i];
    return span && Number.isFinite(span)
      ? Math.min(cols, Math.max(1, span))
      : 1;
  });
};

/** The swatches, row by row, each by its index and span. */
const rowsOf = (spans: number[], cols: number) => {
  const rows: { i: number; span: number }[][] = [];
  let row: { i: number; span: number }[] = [];
  let used = 0;
  spans.forEach((span, i) => {
    if (used + span > cols && row.length > 0) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push({ i, span });
    used += span;
  });
  if (row.length > 0) {
    rows.push(row);
  }
  return rows;
};

export const gridCells = (
  box: Box,
  cols: number,
  spans: number[],
  gap: number
): Box[] => {
  const rows = rowsOf(spans, cols);
  const count = Math.max(1, rows.length);
  const h = Math.max(0, (box.h - gap * (count - 1)) / count);
  const cells: Box[] = [];
  // One column's width; a swatch spanning more takes the gaps it crosses too.
  const unit = (box.w - gap * (cols - 1)) / cols;
  rows.forEach((row, r) => {
    const widths = row.map(({ span }) => unit * span + gap * (span - 1));
    const filled =
      widths.reduce((sum, w) => sum + w, 0) + gap * (row.length - 1);
    // A short row's swatches widen alike, keeping their gaps, to close it.
    const stretch =
      filled > 0
        ? (box.w - gap * (row.length - 1)) / (filled - gap * (row.length - 1))
        : 1;
    let { x } = box;
    row.forEach(({ i }, j) => {
      const w = (widths[j] ?? 0) * stretch;
      cells[i] = { h, w, x, y: box.y + r * (h + gap) };
      x += w + gap;
    });
  });
  return cells;
};
