/**
 * The lines of the sign-in animation's printed page, measured where the
 * browser actually set them: each title, heading, paragraph line, table row
 * and note, and every word on it, as boxes in the drawing's own units. The
 * animation's pieces are cut from these, so each row of pieces is one line
 * of the page and each piece spans real words of it.
 */

export interface PageWord {
  width: number;
  /** Its left edge, in the drawing's units. */
  x: number;
}

export interface PageLine {
  /** Headings and the title are the accent colour; text is the primary. */
  accent: boolean;
  height: number;
  id: string;
  width: number;
  /** The line's words, left to right. */
  words: PageWord[];
  x: number;
  y: number;
}

/** Each of these sets its text in lines; a table row and the running head are one line each. */
const SET = "header, tr, h3, h4, p, figcaption";
const WORD = /\S+/g;

interface Box {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

/**
 * A box on the screen in the drawing's units, measured from the page's own
 * top-left corner. The sheet slides while hidden; measured against itself,
 * a word is where it is printed, wherever the sheet happens to be.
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

/** Every word box in an element, on the screen. A hyphenated word gives two. */
const wordRects = (element: Element): DOMRect[] => {
  const rects: DOMRect[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const match of (node.textContent ?? "").matchAll(WORD)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      for (const rect of range.getClientRects()) {
        if (rect.width >= 1) {
          rects.push(rect);
        }
      }
    }
  }
  return rects;
};

/** Word boxes grouped into lines by where they sit on the page. */
const groupIntoLines = (boxes: Box[]): Box[][] => {
  const lines: Box[][] = [];
  for (const box of [...boxes].sort((a, b) => a.top - b.top)) {
    const middle = (box.top + box.bottom) / 2;
    const line = lines.find((l) => {
      const [first] = l;
      return first ? middle > first.top && middle < first.bottom : false;
    });
    if (line) {
      line.push(box);
    } else {
      lines.push([box]);
    }
  }
  return lines;
};

export const measurePageLines = (
  page: HTMLElement,
  /** Where the page sits in the drawing, and how wide it is there. */
  origin: { width: number; x: number; y: number }
): PageLine[] => {
  const pageBox = page.getBoundingClientRect();
  const found: Omit<PageLine, "id">[] = [];
  for (const element of page.querySelectorAll(SET)) {
    // A paragraph inside a table row or the running head is already counted.
    if (element.parentElement?.closest(SET)) {
      continue;
    }
    const accent = element.matches("h3, h4");
    const boxes = wordRects(element).map((rect) =>
      toDrawing(pageBox, origin, rect)
    );
    for (const line of groupIntoLines(boxes)) {
      const words = line
        .sort((a, b) => a.left - b.left)
        .map((b) => ({ width: b.right - b.left, x: b.left }));
      const left = Math.min(...line.map((b) => b.left));
      const right = Math.max(...line.map((b) => b.right));
      const top = Math.min(...line.map((b) => b.top));
      const bottom = Math.max(...line.map((b) => b.bottom));
      found.push({
        accent,
        height: bottom - top,
        width: right - left,
        words,
        x: left,
        y: top,
      });
    }
  }
  return found
    .filter((line) => line.width > 2 && line.height > 2)
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((line, i) => ({ ...line, id: `line-${i}` }));
};
