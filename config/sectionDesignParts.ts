import type { BrandKitDoc } from "./brandKit.js";
import { createConceptElement } from "./conceptDefaults.js";
import type { ConceptSlot } from "./conceptSlots.js";
import { DEFAULT_SECTION_LAYOUT } from "./pageSectionStyle.js";
import type { PageContentSection } from "./pageSections.js";
import type {
  ReviewConceptElement,
  ReviewConceptElementKind,
} from "./reviewConcept.js";

/**
 * The parts the section designs (sectionDesigns.ts) are built from: type set
 * at real sizes, quiet secondary lines, stacks and rows, and picture frames
 * to fill. Each is an ordinary component, editable once placed.
 */

export type Make = (
  kind: ReviewConceptElementKind,
  patch?: Partial<ReviewConceptElement>
) => ReviewConceptElement;

export const make =
  (brand?: BrandKitDoc | null): Make =>
  (kind, patch = {}) => ({
    ...createConceptElement(kind, brand),
    ...patch,
  });

/** How much a secondary line is quieted, as an opacity in %. */
const QUIET = 62;

type Weight = ReviewConceptElement["fontWeight"];

/** A line of words at a size and weight; quiet ones are dimmed. */
export const words = (
  el: Make,
  text: string,
  size: number,
  weight: Weight = 400,
  quiet = false
): ReviewConceptElement =>
  el("text", {
    fontSize: size,
    fontWeight: weight,
    lineHeight: size >= 32 ? 1.05 : 1.45,
    text,
    ...(quiet ? { effects: { opacity: QUIET } } : {}),
  });

/** Elements stacked top to bottom, as one block. */
export const stack = (
  el: Make,
  elements: ReviewConceptElement[],
  gap = 8,
  align: ConceptSlot["align"] = "stretch"
): ReviewConceptElement =>
  el("group", {
    group: { align, elements, gap, layout: "column", wrap: false },
  });

/** Elements side by side, as one block. */
export const line = (
  el: Make,
  elements: ReviewConceptElement[],
  gap = 8
): ReviewConceptElement =>
  el("group", {
    group: { align: "center", elements, gap, layout: "row", wrap: false },
  });

/** A grid of as many columns as fit, each at least `columnMin` wide. */
export const grid = (
  elements: ReviewConceptElement[],
  columnMin: number,
  gap = 24
): ConceptSlot => ({
  align: "stretch",
  columnMin,
  elements,
  gap,
  layout: "grid",
});

export const row = (
  elements: ReviewConceptElement[],
  gap = 12,
  justify: ConceptSlot["justify"] = "start"
): ConceptSlot => ({
  align: "center",
  elements,
  gap,
  justify,
  layout: "row",
  wrap: true,
});

export const column = (
  elements: ReviewConceptElement[],
  gap = 12
): ConceptSlot => ({
  align: "stretch",
  elements,
  gap,
  layout: "column",
});

/** A picture frame to fill: empty until a picture is chosen. */
export const frame = (
  el: Make,
  height: number,
  width?: number,
  radius = 8
): ReviewConceptElement =>
  el("image", {
    layoutItem: {
      height: { mode: "fixed", value: height },
      width: width ? { mode: "fixed", value: width } : { mode: "fill" },
    },
    radius,
  });

/** A list item with a tick before it. */
export const ticked = (
  el: Make,
  text: string,
  size = 14
): ReviewConceptElement =>
  line(
    el,
    [
      el("icon", { iconName: "Tick02Icon", iconSize: size + 2 }),
      words(el, text, size),
    ],
    8
  );

/**
 * A second action beside the first: its outline in the first's color, its
 * words the same color, no fill.
 */
export const ghost = (el: Make, text: string): ReviewConceptElement => {
  const solid = el("button");
  return el("button", {
    background: "transparent",
    borderColor: solid.background,
    borderWidth: 1,
    color: solid.background,
    text,
  });
};

/** A thin rule across the block it sits in. */
export const rule = (el: Make): ReviewConceptElement => el("divider");

export const layout = (
  patch: Partial<NonNullable<PageContentSection["layout"]>>
): Pick<PageContentSection, "layout"> => ({
  layout: { ...DEFAULT_SECTION_LAYOUT, ...patch },
});

/** Blocks stacked and centered, under centered words. */
export const centered = (
  elements: ReviewConceptElement[],
  gap = 20
): ConceptSlot => ({
  align: "center",
  elements,
  gap,
  layout: "column",
});

/** Two columns of set shares, as "1fr 1fr" or "2fr 3fr". */
export const halves = (
  elements: ReviewConceptElement[],
  columnWidths = "1fr 1fr",
  gap = 48
): ConceptSlot => ({
  align: "center",
  columns: 2,
  columnWidths,
  elements,
  gap,
  layout: "grid",
});

export const icon = (el: Make, iconName: string, size = 20) =>
  el("icon", {
    iconName: iconName as ReviewConceptElement["iconName"],
    iconSize: size,
  });

/**
 * A box holding blocks: a card in the kit's own look (its fill, corners
 * and padding), with no title of its own, its blocks in its body.
 */
export const panel = (
  el: Make,
  elements: ReviewConceptElement[],
  { group, ...patch }: Partial<ReviewConceptElement> = {}
): ReviewConceptElement =>
  el("card", {
    radius: 16,
    text: "",
    ...patch,
    slots: {
      body: {
        align: "start",
        gap: 12,
        layout: "column",
        ...group,
        elements,
      },
    },
  });
