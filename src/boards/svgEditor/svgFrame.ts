import paper from "paper";

/** Reading an SVG file's own frame, and loading it in its own units. */

const NUMBER = /^-?\d+(\.\d+)?/;

const lengthOf = (value: string | null): number | null => {
  const match = value ? NUMBER.exec(value.trim()) : null;
  return match ? Number(match[0]) : null;
};

const VIEWBOX_SEPARATOR = /[\s,]+/;

/** The file's own frame: its viewBox, else its width and height. */
export const frameOf = (svg: string): paper.Rectangle => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  const box = (root.getAttribute("viewBox") ?? "")
    .split(VIEWBOX_SEPARATOR)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  if (box.length === 4 && box[2] > 0 && box[3] > 0) {
    return new paper.Rectangle(box[0], box[1], box[2], box[3]);
  }
  const width = lengthOf(root.getAttribute("width")) ?? 512;
  const height = lengthOf(root.getAttribute("height")) ?? 512;
  return new paper.Rectangle(0, 0, width, height);
};

/**
 * The file with its width and height set to its viewBox, so it loads in its
 * own units. paper.js maps a viewBox onto the width and height and ignores
 * preserveAspectRatio, so a file whose two disagree came in squashed. The
 * real width and height go back on save.
 */
export const inOwnUnits = (svg: string, frame: paper.Rectangle): string => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  if (doc.querySelector("parsererror") || root.localName !== "svg") {
    return svg;
  }
  root.setAttribute("width", `${frame.width}`);
  root.setAttribute("height", `${frame.height}`);
  root.setAttribute(
    "viewBox",
    `${frame.x} ${frame.y} ${frame.width} ${frame.height}`
  );
  return new XMLSerializer().serializeToString(doc);
};
