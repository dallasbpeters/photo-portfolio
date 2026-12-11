import { createConceptElement } from "../../../config/conceptDefaults.js";
import type { ConceptSlot } from "../../../config/conceptSlots.js";
import { stepsOf, withStep } from "../../../config/conceptSteps.js";
import { type LayerClip, pasteLayers } from "../../../config/pageClipboard.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import type {
  ReviewConceptElement,
  ReviewConceptElementKind,
} from "../../../config/reviewConcept.js";
import { isSectionBox, sectionOf } from "./htmlSection";
import { flattenDeep, isShown, onlyChild } from "./htmlTree";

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
const WEB = /^https?:\/\//i;
const SPACES = /\s+/;
const COPIED_WIDTH = /data-board-width="(\d+)"/;
const WINDOW_WIDTH = /data-board-window="(\d+)"/;
const UNSAFE_TAGS =
  "script, noscript, iframe, object, embed, frame, frameset, meta, base";
const LOAD_MS = 2500;
/** How deep the walk reads before it stops making groups. */
const MAX_READ_DEPTH = 12;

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

let pen: CanvasRenderingContext2D | null = null;

/**
 * A computed color as hex; transparent when it draws nothing. Any color the
 * browser draws is read, oklch and color() as well as rgb: one pixel is
 * painted in it and read back.
 */
const hex = (value: string): string | null => {
  pen ??= document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  if (!(pen && value)) {
    return null;
  }
  pen.clearRect(0, 0, 1, 1);
  pen.fillStyle = "#000000";
  pen.fillStyle = value;
  pen.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = pen.getImageData(0, 0, 1, 1).data;
  if (a === 0) {
    return "transparent";
  }
  const part = (n: number) => n.toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}${a < 255 ? part(a) : ""}`;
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

/**
 * A box's width in its parent: the parent's full width, or its own. A box
 * set in the middle of a wider one (a page's content column) keeps its
 * width as a most, so it narrows with a phone's screen.
 */
const widthIn = (
  rect: DOMRect,
  room: number,
  fixed: boolean,
  centered = false
): Pick<ReviewConceptElement, "layoutItem"> => {
  if (rect.width >= room - 2) {
    return { layoutItem: { width: { mode: "fill" } } };
  }
  if (centered) {
    return {
      layoutItem: {
        maxWidth: Math.round(rect.width),
        width: { mode: "relative", value: 100 },
      },
    };
  }
  // Narrower than its parent: its own width, so a column can't stretch it.
  return fixed
    ? {
        layoutItem: { width: { mode: "fixed", value: Math.round(rect.width) } },
      }
    : { layoutItem: { width: { mode: "fit" } } };
};

const CONTROL_TAGS = new Set(["a", "button"]);
const BLOCK_TAGS = new Set(["img", "svg", "video", "input", "textarea", "hr"]);

/** Whether an element lays out as a box among others, not words in a line. */
const isBox = (el: Element, win: Window) => {
  if (BLOCK_TAGS.has(el.tagName.toLowerCase())) {
    return true;
  }
  const s = win.getComputedStyle(el);
  // A button-like link or chip, set in a line, is a box of its own.
  if (s.display !== "inline" && s.display !== "contents") {
    return true;
  }
  return CONTROL_TAGS.has(el.tagName.toLowerCase()) && drawn(s);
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
    ...widthIn(rect, room, false),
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

/** Whether a box sits in the middle of its parent, with room on each side. */
const isCentered = (el: Element, rect: DOMRect) => {
  const parent = el.parentElement?.getBoundingClientRect();
  if (!parent) {
    return false;
  }
  const left = rect.left - parent.left;
  const right = parent.right - rect.right;
  return left > 8 && Math.abs(left - right) <= 2;
};

/** A grid's least column width: its columns fold onto a phone's screen. */
const columnMinOf = (rect: DOMRect, columns: number, gap: number) =>
  Math.floor(((rect.width - gap * (columns - 1)) / columns) * 0.85);

/** A box of boxes: a row, column or grid group, with its own surface. */
const group = (
  s: CSSStyleDeclaration,
  rect: DOMRect,
  room: number,
  elements: ReviewConceptElement[],
  centered = false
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
  // A column holding a centred box centres it, as its margins did.
  const centers =
    layout === "column" && elements.some((e) => e.layoutItem?.maxWidth);
  return layer("group", {
    ...surface(s),
    group: {
      align: centers
        ? "center"
        : (align(s.alignItems) ?? (row ? "start" : "stretch")),
      elements,
      gap,
      justify: justify(s.justifyContent),
      layout,
      paddingBottom: Math.round(px(s.paddingBottom)),
      paddingLeft: Math.round(px(s.paddingLeft)),
      paddingRight: Math.round(px(s.paddingRight)),
      paddingTop: Math.round(px(s.paddingTop)),
      wrap: s.flexWrap === "wrap",
      ...(layout === "grid"
        ? {
            columnMin: columnMinOf(rect, columns, gap),
            columns: Math.min(columns, 12),
          }
        : {}),
      ...(grid && px(s.rowGap) ? { rowGap: Math.round(px(s.rowGap)) } : {}),
    },
    paddingX: 0,
    paddingY: 0,
    ...widthIn(rect, room, true, centered),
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
  if (!isShown(el, walk.win)) {
    return [];
  }
  const own = media(el, s, rect);
  if (own || BLOCK_TAGS.has(el.tagName.toLowerCase())) {
    return own ? [own] : [];
  }
  const boxes = [...el.children].some((child) => isBox(child, walk.win));
  if (!boxes) {
    const made = words(el as HTMLElement, s, rect, room);
    return made ? [made] : spacer(el, s, rect, walk.win);
  }
  const plain =
    !drawn(s) &&
    px(s.paddingTop) + px(s.paddingLeft) === 0 &&
    depth > 0 &&
    rect.width >= room - 2;
  // A wrapper round one thing is left out before going in, so it costs
  // the thing inside no level of nesting.
  const only = plain ? onlyChild(el, walk.win) : null;
  if (only) {
    return toLayers(only, depth, room, walk);
  }
  const inner = rect.width - px(s.paddingLeft) - px(s.paddingRight);
  const children = [...el.childNodes].flatMap((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      return looseText(node, s);
    }
    return isElement(node) ? toLayers(node, depth + 1, inner, walk) : [];
  });
  // Far too deep to be anything but noise, or a wrapper whose other parts
  // drew nothing: its children. How deep groups may go is settled once the
  // whole is read (flattenDeep), after wrappers are taken out.
  if (depth > MAX_READ_DEPTH || (plain && children.length <= 1)) {
    return children;
  }
  return children.length || drawn(s)
    ? [group(s, rect, room, children, isCentered(el, rect))]
    : [];
};

/**
 * An empty box that holds a place in a grid or row (a column kept open for
 * a picture laid over it): an empty group its size, so the columns stay.
 */
const spacer = (
  el: Element,
  s: CSSStyleDeclaration,
  rect: DOMRect,
  win: Window
): ReviewConceptElement[] => {
  const parent = el.parentElement && win.getComputedStyle(el.parentElement);
  const holdsPlace =
    parent &&
    (parent.display.endsWith("grid") ||
      (parent.display.endsWith("flex") &&
        parent.flexDirection.startsWith("row")));
  if (!holdsPlace || s.position === "absolute") {
    return [];
  }
  return [
    layer("group", {
      ...surface(s),
      group: { elements: [], gap: 0, layout: "column" },
      layoutItem: {
        height: { mode: "fixed", value: Math.round(rect.height) },
        width: { mode: "fixed", value: Math.round(rect.width) },
      },
      paddingX: 0,
      paddingY: 0,
    }),
  ];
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
  // Drawn off screen, a lazy picture would never load, and a box sized by
  // it would be read as empty (a Webflow export's, a BYQ section's).
  for (const img of doc.querySelectorAll("img")) {
    img.setAttribute("loading", "eager");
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

/** Pasted HTML: one layer, and the page section it is when it is one. */
export interface PastedHtml extends LayerClip {
  section: PageContentSection | null;
}

/**
 * The HTML as one layer to paste: drawn at the width it was copied at (or
 * the page's), read back, and boxed where it lands on the page. A whole
 * section of a web page is a page section as well (htmlSection.ts).
 */
export const htmlToLayers = async (
  html: string,
  pageWidth: number
): Promise<PastedHtml | null> => {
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
    const first = root.firstElementChild;
    // A copy spans the page when it was as wide as the window it came from.
    const from = Number(WINDOW_WIDTH.exec(body)?.[1]) || 0;
    const spans = copied ? from > 0 && Number(copied) >= from - 2 : true;
    const whole = Boolean(first && isSectionBox(first, width, spans));
    // A section is no layer itself: what it holds may nest one level more.
    const made = [...root.childNodes].flatMap((node) =>
      isElement(node) ? toLayers(node, whole ? 0 : 1, width, { win }) : []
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
    const top = root === doc.body ? doc.body : (root.firstElementChild ?? root);
    const rect = top.getBoundingClientRect();
    const section =
      first && whole ? sectionOf(element, win.getComputedStyle(first)) : null;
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
          element: {
            ...(flattenDeep([element], 0)[0] ?? element),
            layoutItem: undefined,
          },
        },
      ],
      section,
    };
  } finally {
    frame.remove();
  }
};

/** The page with the clip's layers added to its first state, or null. */
export const withPastedLayers = (
  page: PageDesign,
  clip: LayerClip
): PageDesign | null => {
  const [step] = stepsOf(page.concept);
  const pasted = step && pasteLayers(page, step.elements, clip);
  return pasted
    ? {
        ...page,
        boxes: { ...page.boxes, ...pasted.boxes },
        concept: withStep(page.concept, 0, {
          ...step,
          elements: pasted.elements,
        }),
      }
    : null;
};
