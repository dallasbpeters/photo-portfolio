/**
 * paper.js writes its own style defaults onto every element it exports,
 * including values SVG does not accept: `stroke-width="none"`,
 * `font-size="none"`, an empty `stroke-dasharray`. Browsers skip them, but
 * other tools read them as errors. This takes those out, drops stroke
 * settings from shapes that have no stroke, and puts back the file's title
 * so the logo still has a name for screen readers.
 */

/** Attributes where "none" is not a value SVG accepts. */
const NO_NONE = new Set([
  "fill-rule",
  "font-family",
  "font-size",
  "font-weight",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-width",
  "text-anchor",
]);

/** Settings that only change how a stroke is drawn. */
const STROKE_ONLY = [
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-width",
];

const NORMAL_BLEND = /^\s*mix-blend-mode:\s*normal;?\s*$/;

const tidyElement = (element: Element) => {
  for (const { name, value } of [...element.attributes]) {
    const empty = value.trim() === "";
    if (empty || (value === "none" && NO_NONE.has(name))) {
      element.removeAttribute(name);
    }
  }
  const style = element.getAttribute("style");
  if (style !== null && NORMAL_BLEND.test(style)) {
    element.removeAttribute("style");
  }
  // A shape (not a group, whose children may set a stroke of their own)
  // with no stroke has no use for the stroke's width, joins or dashes.
  const isShape = element.children.length === 0 && element.tagName !== "g";
  if (isShape && element.getAttribute("stroke") === "none") {
    for (const name of STROKE_ONLY) {
      element.removeAttribute(name);
    }
  }
};

/** Namespace declarations first, then the rest from A to Z. */
const attributeOrder = (a: Attr, b: Attr) => {
  const aNs = a.name === "xmlns" || a.name.startsWith("xmlns:");
  const bNs = b.name === "xmlns" || b.name.startsWith("xmlns:");
  if (aNs !== bNs) {
    return aNs ? -1 : 1;
  }
  return a.name.localeCompare(b.name);
};

/**
 * Writes the attributes back in a fixed order, so the same drawing always
 * saves as the same text and a diff shows only what changed. Attr nodes are
 * moved whole, which keeps namespaced ones (xlink:href) intact.
 */
const sortAttributes = (element: Element) => {
  const sorted = [...element.attributes].sort(attributeOrder);
  for (const attr of sorted) {
    element.removeAttributeNode(attr);
  }
  for (const attr of sorted) {
    element.setAttributeNodeNS(attr);
  }
};

/** Cleans an exported SVG in place, and names it with `title`. */
export const tidySvg = (root: SVGSVGElement, title: string | null) => {
  for (const element of [root, ...root.querySelectorAll("*")]) {
    tidyElement(element);
  }
  for (const old of root.querySelectorAll(":scope > title")) {
    old.remove();
  }
  if (title) {
    const node = root.ownerDocument.createElementNS(
      "http://www.w3.org/2000/svg",
      "title"
    );
    node.textContent = title;
    root.prepend(node);
    root.setAttribute("role", "img");
  } else {
    root.removeAttribute("role");
  }
  for (const element of [root, ...root.querySelectorAll("*")]) {
    sortAttributes(element);
  }
};

/** The file's own title, so saving the edit keeps it. */
export const titleOf = (root: Element): string | null =>
  root.querySelector(":scope > title")?.textContent?.trim() || null;
