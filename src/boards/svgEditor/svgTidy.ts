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

const SVG_NS = "http://www.w3.org/2000/svg";
const XLINK_NS = "http://www.w3.org/1999/xlink";

/**
 * Values that are SVG's own defaults, so writing them says nothing: paper
 * puts them on every group it exports. stroke-miterlimit is not here: SVG's
 * default is 4 and paper's 10, so it goes only where nothing is stroked.
 */
const DEFAULTS: Record<string, readonly string[]> = {
  "fill-rule": ["nonzero"],
  "font-style": ["normal"],
  "font-weight": ["400", "normal"],
  "stroke-dashoffset": ["0"],
  "stroke-linecap": ["butt"],
  "stroke-linejoin": ["miter"],
  "stroke-width": ["1"],
  "text-anchor": ["start"],
};

/** Elements whose text is content: never indented inside. */
const KEEP_TEXT = new Set([
  "text",
  "tspan",
  "textPath",
  "title",
  "desc",
  "style",
]);

const isDrawn = (el: Element) =>
  el.children.length === 0 && el.localName !== "g";

/** Whether anything under (or at) `el` draws a stroke. */
const strokes = (el: Element): boolean =>
  [el, ...el.querySelectorAll("*")].some((node) => {
    const stroke = node.getAttribute("stroke");
    return stroke !== null && stroke !== "none";
  });

/** Whether a group above `el` sets a stroke it would otherwise inherit. */
const inheritsStroke = (el: Element): boolean => {
  for (let up = el.parentElement; up; up = up.parentElement) {
    const stroke = up.getAttribute("stroke");
    if (stroke !== null) {
      return stroke !== "none";
    }
  }
  return false;
};

/** Attributes set to SVG's own defaults. */
const dropDefaultValues = (el: Element) => {
  for (const [name, values] of Object.entries(DEFAULTS)) {
    if (values.includes(el.getAttribute(name) ?? "")) {
      el.removeAttribute(name);
    }
  }
};

/** A group's miter limit, onto the outlined shapes that need it. */
const moveMiterLimit = (el: Element) => {
  const limit = el.getAttribute("stroke-miterlimit");
  if (limit === null) {
    return;
  }
  if (el.localName === "g") {
    for (const shape of [...el.querySelectorAll("*")].filter(isDrawn)) {
      if (strokes(shape) && !shape.hasAttribute("stroke-miterlimit")) {
        shape.setAttribute("stroke-miterlimit", limit);
      }
    }
    el.removeAttribute("stroke-miterlimit");
  } else if (!strokes(el)) {
    el.removeAttribute("stroke-miterlimit");
  }
};

/** stroke="none" where nothing above it strokes: SVG's default already. */
const dropPlainStrokeNone = (el: Element) => {
  if (el.getAttribute("stroke") === "none" && !inheritsStroke(el)) {
    el.removeAttribute("stroke");
  }
};

/**
 * A group's fill="none" matters only to a shape inside with none of its
 * own; when every one sets its own, the group's says nothing.
 */
const dropGroupFillNone = (el: Element) => {
  if (el.localName !== "g" || el.getAttribute("fill") !== "none") {
    return;
  }
  const shapes = [...el.querySelectorAll("*")].filter(isDrawn);
  if (shapes.every((shape) => shape.hasAttribute("fill"))) {
    el.removeAttribute("fill");
  }
};

const dropDefaults = (root: Element) => {
  for (const el of [root, ...root.querySelectorAll("*")]) {
    dropDefaultValues(el);
    moveMiterLimit(el);
    dropPlainStrokeNone(el);
    dropGroupFillNone(el);
  }
};

/**
 * paper's notes on an element, as `data-paper-data` JSON. A group made in
 * the editor is written as `data-group` (restoreGroupMarks reads it back);
 * a text's font is already `data-font-ref`; anything else is kept.
 */
const tidyPaperData = (root: Element) => {
  for (const el of root.querySelectorAll("[data-paper-data]")) {
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(el.getAttribute("data-paper-data") ?? "{}");
    } catch {
      continue;
    }
    const { fontRef: _font, grouped, ...rest } = data;
    if (grouped === true) {
      el.setAttribute("data-group", "");
    }
    if (Object.keys(rest).length > 0) {
      el.setAttribute("data-paper-data", JSON.stringify(rest));
    } else {
      el.removeAttribute("data-paper-data");
    }
  }
};

/** Groups that say nothing at all, with their children put in their place. */
const unwrapBareGroups = (root: Element) => {
  for (const g of [...root.querySelectorAll("g")].reverse()) {
    if (g.attributes.length === 0) {
      g.replaceWith(...g.childNodes);
    }
  }
};

/** paper's version stamp, and the link namespace when nothing links. */
const tidyRoot = (root: Element) => {
  root.removeAttribute("version");
  const links = [...root.querySelectorAll("*")].some((el) =>
    [...el.attributes].some((attr) => attr.namespaceURI === XLINK_NS)
  );
  if (!links) {
    root.removeAttribute("xmlns:xlink");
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
  tidyPaperData(root);
  dropDefaults(root);
  unwrapBareGroups(root);
  tidyRoot(root);
  for (const old of root.querySelectorAll(":scope > title")) {
    old.remove();
  }
  if (title) {
    const node = root.ownerDocument.createElementNS(SVG_NS, "title");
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

/**
 * The file indented, one element a line, two spaces a level, so it reads
 * and diffs like a file written by hand. Text content is left as it is:
 * whitespace inside a <text> is drawn.
 */
export const formatSvg = (svg: string): string => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (doc.querySelector("parsererror")) {
    return svg;
  }
  const indent = (el: Element, depth: number) => {
    if (KEEP_TEXT.has(el.localName)) {
      return;
    }
    const nodes = [...el.childNodes];
    const onlyElements = nodes.every(
      (n) => n.nodeType === 1 || (n.nodeType === 3 && !n.textContent?.trim())
    );
    if (!onlyElements || el.children.length === 0) {
      return;
    }
    for (const n of nodes) {
      if (n.nodeType === 3) {
        n.remove();
      }
    }
    const pad = (d: number) => doc.createTextNode(`\n${"  ".repeat(d)}`);
    for (const child of [...el.children]) {
      el.insertBefore(pad(depth + 1), child);
      indent(child, depth + 1);
    }
    el.append(pad(depth));
  };
  indent(doc.documentElement, 0);
  return `${new XMLSerializer().serializeToString(doc)}\n`;
};

export const serializeSvg = (element: Element): string =>
  new XMLSerializer().serializeToString(element);

/** A saved file's `data-group` marks read back as paper's group notes. */
export const restoreGroupMarks = (svg: string): string => {
  if (!svg.includes("data-group")) {
    return svg;
  }
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (doc.querySelector("parsererror")) {
    return svg;
  }
  for (const el of doc.querySelectorAll("[data-group]")) {
    el.removeAttribute("data-group");
    el.setAttribute("data-paper-data", JSON.stringify({ grouped: true }));
  }
  return new XMLSerializer().serializeToString(doc);
};
