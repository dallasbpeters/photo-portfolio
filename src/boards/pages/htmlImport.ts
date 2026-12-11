import { createConceptElement } from "../../../config/conceptDefaults.js";
import {
  type ConceptSlot,
  MAX_GROUP_DEPTH,
  MAX_SLOT_ELEMENTS,
} from "../../../config/conceptSlots.js";
import type { LayerClip } from "../../../config/pageClipboard.js";
import type {
  ReviewConceptElement,
  ReviewConceptElementKind,
} from "../../../config/reviewConcept.js";

/**
 * HTML and CSS, pasted into the page builder, made into its own layers, as
 * Paper's Chrome extension does: what the Board Capture extension copies
 * from any web page (an element with its computed styles written inline),
 * HTML copied from a browser, or HTML and a <style> typed as code.
 *
 * The HTML is drawn in a hidden frame with scripts off, at the width it was
 * copied at, and read back from what the browser drew: each box's layout,
 * colors, type, corners and borders. Boxes become layout groups (rows,
 * columns or grids), words become text, buttons and links, pictures become
 * images. A wrapper that draws nothing is left out, and what nests deeper
 * than a group can go is set in the group above it.
 */

/** What the Board Capture extension marks its copies with. */
export const BOARD_COPY = "data-board-copy";
/** What ⌘C in the builder puts on the clipboard: paste its own layers. */
export const LAYERS_MARK = "board-page-layers";

const WEIGHTS = [400, 500, 600, 700] as const;
const RGB = /rgba?\(([^)]+)\)/;
const WEB = /^https?:\/\//i;
const SPACES = /\s+/;
const RGB_PARTS = /[\s,/]+/;
const COPIED_WIDTH = /data-board-width="(\d+)"/;
const UNSAFE_TAGS =
  "script, noscript, iframe, object, embed, frame, frameset, meta, base";
const LOAD_MS = 2500;

/** HTML on the clipboard worth making layers of, else null. */
export const clipboardHtml = (data: DataTransfer | null): string | null => {
  if (!data) {
    return null;
  }
  const text = data.getData("text/plain").trim();
  if (text === LAYERS_MARK) {
    return null;
  }
  const html = data.getData("text/html").trim();
  if (html) {
    return html;
  }
  return text.startsWith("<") && text.includes(">") ? text : null;
};

/** An element, from the hidden frame's own window as well as this one. */
const isElement = (node: Node): node is Element =>
  node.nodeType === Node.ELEMENT_NODE;

const px = (value: string) => Number.parseFloat(value) || 0;

/** A computed color as hex; transparent when it draws nothing. */
const hex = (value: string): string | null => {
  const match = RGB.exec(value);
  if (!match?.[1]) {
    return null;
  }
  const [r = 0, g = 0, b = 0, a = 1] = match[1]
    .split(RGB_PARTS)
    .filter(Boolean)
    .map(Number);
  if (a === 0) {
    return "transparent";
  }
  const part = (n: number) =>
    Math.round(Math.max(0, Math.min(255, n)))
      .toString(16)
      .padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}${a < 1 ? part(a * 255) : ""}`;
};

const weight = (value: string) => {
  const n = Number(value) || 400;
  return WEIGHTS.reduce((best, w) =>
    Math.abs(w - n) < Math.abs(best - n) ? w : best
  );
};

const family = (value: string): ReviewConceptElement["fontFamily"] => {
  const v = value.toLowerCase();
  if (v.includes("mono")) {
    return "mono";
  }
  return v.includes("serif") && !v.includes("sans-serif") ? "serif" : "sans";
};

const align = (value: string) =>
  (
    ({
      center: "center",
      end: "end",
      "flex-end": "end",
      "flex-start": "start",
      start: "start",
      stretch: "stretch",
    }) as Record<string, ConceptSlot["align"]>
  )[value];

const justify = (value: string) =>
  (
    ({
      center: "center",
      end: "end",
      "flex-end": "end",
      "space-around": "around",
      "space-between": "between",
      "space-evenly": "evenly",
    }) as Record<string, ConceptSlot["justify"]>
  )[value] ?? "start";

/** The surface every box keeps: fill, corners and border. */
const surface = (s: CSSStyleDeclaration) => {
  const background = hex(s.backgroundColor) ?? "transparent";
  const borderWidth = Math.round(px(s.borderTopWidth));
  return {
    background,
    ...(borderWidth > 0 && s.borderTopStyle !== "none"
      ? { borderColor: hex(s.borderTopColor) ?? "#000000", borderWidth }
      : { borderWidth: 0 }),
    radius: Math.round(px(s.borderTopLeftRadius)),
  };
};

/** Whether a box draws anything of its own. */
const drawn = (s: CSSStyleDeclaration) =>
  (hex(s.backgroundColor) ?? "transparent") !== "transparent" ||
  (px(s.borderTopWidth) > 0 && s.borderTopStyle !== "none") ||
  s.backgroundImage !== "none" ||
  s.boxShadow !== "none";

const type = (s: CSSStyleDeclaration) => {
  const size = px(s.fontSize) || 16;
  const line = s.lineHeight === "normal" ? 1.2 : px(s.lineHeight) / size;
  const textAlign = s.textAlign === "start" ? "left" : s.textAlign;
  return {
    color: hex(s.color) ?? "#000000",
    fontFamily: family(s.fontFamily),
    fontSize: Math.round(size),
    fontWeight: weight(s.fontWeight),
    lineHeight: Math.round(Math.max(1, Math.min(2.4, line)) * 20) / 20,
    ...(["left", "center", "right", "justify"].includes(textAlign)
      ? { textAlign: textAlign as ReviewConceptElement["textAlign"] }
      : {}),
  };
};

const layer = (
  kind: ReviewConceptElementKind,
  patch: Partial<ReviewConceptElement>
): ReviewConceptElement => ({ ...createConceptElement(kind), ...patch });

/** A box's width in its parent: the parent's full width, or its own. */
const widthIn = (
  rect: DOMRect,
  room: number,
  fixed: boolean
): Pick<ReviewConceptElement, "layoutItem"> => {
  if (rect.width >= room - 2) {
    return { layoutItem: { width: { mode: "fill" } } };
  }
  return fixed
    ? {
        layoutItem: { width: { mode: "fixed", value: Math.round(rect.width) } },
      }
    : {};
};

const BLOCK_TAGS = new Set(["img", "svg", "video", "input", "textarea", "hr"]);

/** Whether an element lays out as a box among others, not words in a line. */
const isBox = (el: Element, win: Window) => {
  if (BLOCK_TAGS.has(el.tagName.toLowerCase())) {
    return true;
  }
  const { display } = win.getComputedStyle(el);
  return !(display.startsWith("inline") || display === "contents");
};

/** Words, a button or a link: an element holding only a line of words. */
const words = (
  el: HTMLElement,
  s: CSSStyleDeclaration,
  rect: DOMRect,
  room: number
): ReviewConceptElement | null => {
  const text = el.innerText.trim().slice(0, 500);
  if (!text) {
    return null;
  }
  const tag = el.tagName.toLowerCase();
  const href = tag === "a" ? (el as HTMLAnchorElement).href : "";
  const looksLikeButton =
    tag === "button" ||
    el.getAttribute("role") === "button" ||
    (tag === "a" && drawn(s));
  let kind: ReviewConceptElementKind = "text";
  if (looksLikeButton) {
    kind = "button";
  } else if (tag === "a") {
    kind = "link";
  }
  return layer(kind, {
    ...surface(s),
    ...type(s),
    ...(WEB.test(href) ? { href } : {}),
    paddingX: Math.round(px(s.paddingLeft)),
    paddingY: Math.round(px(s.paddingTop)),
    text,
    ...(kind === "text" ? widthIn(rect, room, false) : {}),
  });
};

/** A picture, an input or a rule: the elements that are not words. */
const media = (
  el: Element,
  s: CSSStyleDeclaration,
  rect: DOMRect
): ReviewConceptElement | null => {
  const tag = el.tagName.toLowerCase();
  const size = {
    layoutItem: {
      height: { mode: "fixed" as const, value: Math.round(rect.height) },
      width: { mode: "fixed" as const, value: Math.round(rect.width) },
    },
  };
  if (tag === "img") {
    const img = el as HTMLImageElement;
    const src = img.currentSrc || img.src;
    return layer("image", {
      ...size,
      imageAlt: img.alt.slice(0, 300),
      imageFit: s.objectFit === "contain" ? "contain" : "cover",
      ...(WEB.test(src) ? { imageUrl: src } : {}),
      radius: Math.round(px(s.borderTopLeftRadius)),
    });
  }
  if (tag === "hr") {
    return layer("divider", {});
  }
  if (tag === "input" || tag === "textarea") {
    const field = el as HTMLInputElement;
    return layer(tag === "input" ? "input" : "textarea", {
      ...surface(s),
      ...type(s),
      ...widthIn(rect, rect.width + 3, true),
      placeholder: field.placeholder.slice(0, 200),
      text: field.value.slice(0, 500),
    });
  }
  return null;
};

interface Walk {
  win: Window;
}

/** A box of boxes: a row, column or grid group, with its own surface. */
const group = (
  s: CSSStyleDeclaration,
  rect: DOMRect,
  room: number,
  elements: ReviewConceptElement[]
): ReviewConceptElement => {
  const flex = s.display.endsWith("flex");
  const grid = s.display.endsWith("grid");
  const row = flex && s.flexDirection.startsWith("row");
  const columns = grid
    ? s.gridTemplateColumns.split(SPACES).filter(Boolean).length
    : 0;
  let layout: ConceptSlot["layout"] = "column";
  if (grid && columns > 1) {
    layout = "grid";
  } else if (row) {
    layout = "row";
  }
  const gap = Math.round(px(grid ? s.columnGap : s.gap) || px(s.rowGap));
  return layer("group", {
    ...surface(s),
    group: {
      align: align(s.alignItems) ?? (row ? "start" : "stretch"),
      elements: elements.slice(0, MAX_SLOT_ELEMENTS),
      gap,
      justify: justify(s.justifyContent),
      layout,
      paddingBottom: Math.round(px(s.paddingBottom)),
      paddingLeft: Math.round(px(s.paddingLeft)),
      paddingRight: Math.round(px(s.paddingRight)),
      paddingTop: Math.round(px(s.paddingTop)),
      wrap: s.flexWrap === "wrap",
      ...(layout === "grid" ? { columns: Math.min(columns, 12) } : {}),
      ...(grid && px(s.rowGap) ? { rowGap: Math.round(px(s.rowGap)) } : {}),
    },
    paddingX: 0,
    paddingY: 0,
    ...widthIn(rect, room, true),
  });
};

/** The loose words in a box, between its child boxes, as text layers. */
const looseText = (node: Node, parent: CSSStyleDeclaration) => {
  const text = node.textContent?.trim() ?? "";
  return text
    ? [layer("text", { ...type(parent), text: text.slice(0, 500) })]
    : [];
};

/**
 * An element as layers: none when it draws nothing, one, or (for a wrapper
 * that draws nothing, or one nested past the deepest group) its children.
 */
const toLayers = (
  el: Element,
  depth: number,
  room: number,
  walk: Walk
): ReviewConceptElement[] => {
  const s = walk.win.getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  if (
    s.display === "none" ||
    s.visibility === "hidden" ||
    rect.width < 1 ||
    rect.height < 1
  ) {
    return [];
  }
  const own = media(el, s, rect);
  if (own || BLOCK_TAGS.has(el.tagName.toLowerCase())) {
    return own ? [own] : [];
  }
  const boxes = [...el.children].some((child) => isBox(child, walk.win));
  if (!boxes) {
    const made = words(el as HTMLElement, s, rect, room);
    return made ? [made] : [];
  }
  const inner = rect.width - px(s.paddingLeft) - px(s.paddingRight);
  const children = [...el.childNodes].flatMap((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      return looseText(node, s);
    }
    return isElement(node) ? toLayers(node, depth + 1, inner, walk) : [];
  });
  const plain =
    !drawn(s) && px(s.paddingTop) + px(s.paddingLeft) === 0 && depth > 0;
  // Past the deepest group, or a wrapper round one thing: its children.
  if (depth >= MAX_GROUP_DEPTH || (plain && children.length <= 1)) {
    return children;
  }
  return children.length || drawn(s) ? [group(s, rect, room, children)] : [];
};

/** Takes out what could run or reach out: scripts, frames, handlers. */
const cleaned = (html: string): { body: string; head: string } => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const el of doc.querySelectorAll(UNSAFE_TAGS)) {
    el.remove();
  }
  for (const el of doc.querySelectorAll("*")) {
    for (const attr of [...el.attributes]) {
      const value = attr.value.trim().toLowerCase();
      if (attr.name.startsWith("on") || value.startsWith("javascript:")) {
        el.removeAttribute(attr.name);
      }
    }
  }
  const styles = [...doc.querySelectorAll("style, link[rel='stylesheet']")].map(
    (el) => el.outerHTML
  );
  for (const el of doc.body.querySelectorAll("style, link")) {
    el.remove();
  }
  return { body: doc.body.innerHTML, head: styles.join("") };
};

const loaded = (doc: Document) =>
  Promise.race([
    Promise.all(
      [...doc.images].map((img) => img.decode().catch(() => undefined))
    ),
    new Promise((done) => setTimeout(done, LOAD_MS)),
  ]);

/**
 * The HTML as one layer to paste: drawn at the width it was copied at (or
 * the page's), read back, and boxed where it lands on the page.
 */
export const htmlToLayers = async (
  html: string,
  pageWidth: number
): Promise<LayerClip | null> => {
  const { body, head } = cleaned(html);
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-same-origin");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  const copied = COPIED_WIDTH.exec(body)?.[1];
  const width = Math.min(pageWidth, Number(copied) || pageWidth);
  frame.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;height:4000px;border:0;opacity:0;pointer-events:none`;
  document.body.append(frame);
  try {
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    if (!(doc && win)) {
      return null;
    }
    doc.open();
    doc.write(
      `<!doctype html><html><head><meta charset="utf-8">${head}<style>body{margin:0}</style></head><body>${body}</body></html>`
    );
    doc.close();
    await loaded(doc);
    const root = doc.querySelector(`[${BOARD_COPY}]`) ?? doc.body;
    const made = [...root.childNodes].flatMap((node) =>
      isElement(node) ? toLayers(node, 1, width, { win }) : []
    );
    if (!made.length) {
      return null;
    }
    const element =
      made.length === 1 && made[0]?.group
        ? made[0]
        : group(
            win.getComputedStyle(doc.body),
            doc.body.getBoundingClientRect(),
            width,
            made
          );
    const rect = (
      root === doc.body ? doc.body : (root.firstElementChild ?? root)
    ).getBoundingClientRect();
    const box = {
      height: Math.max(40, Math.round(doc.body.scrollHeight || rect.height)),
      width: Math.round(Math.min(pageWidth, Math.max(rect.width, 40))),
      x: 0,
      y: 0,
    };
    return {
      layers: [
        {
          box: { ...box, x: Math.round((pageWidth - box.width) / 2), y: 40 },
          element: { ...element, layoutItem: undefined },
        },
      ],
    };
  } finally {
    frame.remove();
  }
};
