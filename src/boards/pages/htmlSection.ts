import type { ConceptSlot } from "../../../config/conceptSlots.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import { DEFAULT_SECTION_LAYOUT } from "../../../config/pageSectionStyle.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { flattenDeep } from "./htmlTree";

/**
 * A whole section of a web page, pasted (a BYQ section's Copy HTML, or the
 * Board Capture extension's Copy element on a full-width band), becomes a
 * page section of its own, as BYQ's sections land in Webflow or Framer: its
 * background is the section's fill or picture, and everything in it goes in
 * the section's slot, laid out as it was. A card or a button stays layers.
 */

/** The tags a web page marks its sections with. */
const SECTION_TAGS = new Set(["section", "header", "footer", "main", "nav"]);
/** The least height a full-width box needs to be taken as a section. */
const SECTION_MIN_HEIGHT = 160;
const IMAGE_URL = /url\(["']?(https:\/\/[^"')]+)["']?\)/;
/** The most sections a page holds (sectionInsert.ts MAX_PAGE_SECTIONS). */
const MAX_SECTIONS = 32;

/**
 * Whether the pasted box is a section: a section tag, or a band as wide as
 * the page. Never a copy narrower than the window it came from (`spans`).
 */
export const isSectionBox = (
  top: Element,
  width: number,
  spans: boolean
): boolean => {
  const rect = top.getBoundingClientRect();
  return (
    spans &&
    (SECTION_TAGS.has(top.tagName.toLowerCase()) ||
      (rect.width >= width - 2 && rect.height >= SECTION_MIN_HEIGHT))
  );
};

const SIDES = [
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
] as const;

/**
 * The slot with a wrapper that draws nothing (a page's content column) taken
 * out, its padding kept: one level of nesting freed for what it holds.
 * A column narrower than the section, kept to its width, stays.
 */
const unwrapped = (slot: ConceptSlot): ConceptSlot => {
  const [only] = slot.elements;
  const inner = only?.group;
  const bare =
    slot.elements.length === 1 &&
    inner &&
    !only.layoutItem?.maxWidth &&
    only.background === "transparent" &&
    !only.borderWidth;
  if (!bare) {
    return slot;
  }
  const padding = Object.fromEntries(
    SIDES.map((side) => [side, (slot[side] ?? 0) + (inner[side] ?? 0)])
  );
  return unwrapped({ ...inner, ...padding });
};

/** The pasted group as a page section, its look on the section itself. */
export const sectionOf = (
  element: ReviewConceptElement,
  style: CSSStyleDeclaration
): PageContentSection | null => {
  if (!element.group?.elements.length) {
    return null;
  }
  const opened = unwrapped(element.group);
  const slot = { ...opened, elements: flattenDeep(opened.elements, 0) };
  const { background } = element;
  const image = IMAGE_URL.exec(style.backgroundImage)?.[1];
  return {
    anchor: "section",
    body: "",
    eyebrow: "",
    ...(background === "transparent"
      ? {}
      : { fill: { angle: 180, colors: [background], kind: "color" } }),
    heading: "",
    href: "",
    id: crypto.randomUUID(),
    ...(image
      ? {
          image: {
            fit: style.backgroundSize === "contain" ? "contain" : "cover",
            opacity: 100,
            position: "center",
            url: image.slice(0, 2000),
          },
        }
      : {}),
    // The copy's own spacing is in its slot: the section adds none.
    layout: {
      ...DEFAULT_SECTION_LAYOUT,
      maxWidth: 120,
      minHeight: 0,
      padding: "none",
      valign: "top",
    },
    linkLabel: "",
    placement: "section",
    slot,
  };
};

/** The page with the section added at its end, or null when it is full. */
export const withPastedSection = (
  page: PageDesign,
  section: PageContentSection
): PageDesign | null => {
  const sections = page.sections ?? [];
  return sections.length < MAX_SECTIONS
    ? { ...page, sections: [...sections, section] }
    : null;
};
