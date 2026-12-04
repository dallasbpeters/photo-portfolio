import type { PageBox } from "../../../config/pageDesign.js";

/** The rows a box takes: a box hanging off the top starts at the top. */
const span = (box: PageBox) => {
  const top = Math.max(0, box.y);
  return { bottom: Math.max(top, box.y + box.height), top };
};

/** Shared row boundaries preserve authored overlaps and gaps. Occupied rows
 * can grow when text wraps, moving subsequent rows with them. A box may hang
 * off any edge of the page, as in Framer: off the sides by its margin, off
 * the top by a negative margin on its first row. The sheet clips it. */
export function pageGrid(boxes: PageBox[]) {
  const edges = [
    ...new Set([
      0,
      ...boxes.flatMap((box) => {
        const { bottom, top } = span(box);
        return [top, bottom];
      }),
    ]),
  ].sort((a, b) => a - b);
  const rows = edges.slice(1).map((end, index) => {
    const start = edges[index];
    const size = end - start;
    return boxes.some((box) => box.y <= start && box.y + box.height >= end)
      ? `minmax(${size}px, auto)`
      : `${size}px`;
  });
  return {
    rows: rows.join(" "),
    style: (box: PageBox) => {
      const { bottom, top } = span(box);
      const from = edges.indexOf(top) + 1;
      const above = box.y < 0;
      return {
        gridColumn: 1,
        gridRow: `${from} / ${bottom > top ? edges.indexOf(bottom) + 1 : from + 1}`,
        marginLeft: box.x,
        minWidth: 0,
        width: box.width,
        ...(above
          ? { alignSelf: "start", height: box.height, marginTop: box.y }
          : {}),
      };
    },
  };
}
