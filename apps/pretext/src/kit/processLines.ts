/**
 * The lines of the sign-in animation's printed page, measured where the
 * browser actually set them: each title, heading, paragraph line, table row
 * and note, as a box in the drawing's own units. The blocks are built from
 * these, so each row of blocks is one line of the page and lands on it.
 */

export interface PageLine {
  /** Headings and the title are the accent colour; text is the primary. */
  accent: boolean;
  height: number;
  id: string;
  width: number;
  x: number;
  y: number;
}

/** Elements whose text is set in lines; a table row and the running head count as one. */
const SET_AS_LINES = "h3, h4, p, figcaption";
const SET_AS_ONE = "header, tr";

interface Box {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

/**
 * A box on the screen in the drawing's units, measured from the page's own
 * top-left corner. The sheet slides while hidden; measured against itself,
 * a line is where it is printed, wherever the sheet happens to be.
 */
const toDrawing = (
  page: DOMRect,
  origin: { width: number; x: number; y: number },
  rect: DOMRect
): Box => {
  const scale = page.width / origin.width;
  return {
    bottom: origin.y + (rect.bottom - page.top) / scale,
    left: origin.x + (rect.left - page.left) / scale,
    right: origin.x + (rect.right - page.left) / scale,
    top: origin.y + (rect.top - page.top) / scale,
  };
};

/** One box per line of an element's text: its line rects, joined by row. */
const linesOf = (element: Element): DOMRect[] => {
  const range = document.createRange();
  range.selectNodeContents(element);
  const rows = new Map<number, DOMRect>();
  for (const rect of range.getClientRects()) {
    if (rect.width < 1) {
      continue;
    }
    const key = Math.round(rect.top + rect.height / 2);
    const near = [...rows.keys()].find(
      (k) => Math.abs(k - key) < rect.height / 2
    );
    const at = near ?? key;
    const was = rows.get(at);
    rows.set(
      at,
      was
        ? new DOMRect(
            Math.min(was.left, rect.left),
            Math.min(was.top, rect.top),
            Math.max(was.right, rect.right) - Math.min(was.left, rect.left),
            Math.max(was.bottom, rect.bottom) - Math.min(was.top, rect.top)
          )
        : rect
    );
  }
  return [...rows.values()].sort((a, b) => a.top - b.top);
};

export const measurePageLines = (
  page: HTMLElement,
  /** Where the page sits in the drawing, and how wide it is there. */
  origin: { width: number; x: number; y: number }
): PageLine[] => {
  const pageBox = page.getBoundingClientRect();
  const found: { accent: boolean; rect: DOMRect }[] = [];
  for (const element of page.querySelectorAll(
    `${SET_AS_LINES}, ${SET_AS_ONE}`
  )) {
    const accent = element.matches("h3, h4");
    if (element.matches(SET_AS_ONE)) {
      found.push({ accent, rect: element.getBoundingClientRect() });
      continue;
    }
    // A paragraph inside a table row or header is already counted.
    if (element.closest(SET_AS_ONE)) {
      continue;
    }
    for (const rect of linesOf(element)) {
      found.push({ accent, rect });
    }
  }
  return found
    .map(({ accent, rect }, i) => {
      const box = toDrawing(pageBox, origin, rect);
      return {
        accent,
        height: box.bottom - box.top,
        id: `line-${i}`,
        width: box.right - box.left,
        x: box.left,
        y: box.top,
      };
    })
    .filter((line) => line.width > 2 && line.height > 2)
    .sort((a, b) => a.y - b.y || a.x - b.x);
};
