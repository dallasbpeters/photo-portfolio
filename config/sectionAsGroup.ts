import type { BrandKitDoc } from "./brandKit.js";
import { cleanSlot, everyElement } from "./conceptSlots.js";
import { cleanPageSections } from "./pageSections.js";
import { cleanElement, type ReviewConceptElement } from "./reviewConcept.js";
import { make, words } from "./sectionDesignParts.js";
import {
  designedSection,
  SECTION_DESIGNS,
  type SectionDesignId,
} from "./sectionDesigns.js";

/**
 * A section design as components: its eyebrow, heading and words, then a
 * group holding everything its slot holds, laid out as the section lays it, so a whole section can go where
 * only components go, such as a Stage header card's slot. Every part stays
 * an ordinary component, editable once placed.
 */
export const sectionAsGroup = (
  design: Exclude<SectionDesignId, "blank">,
  brand?: BrandKitDoc | null
): ReviewConceptElement[] => {
  const el = make(brand);
  const [base] = cleanPageSections([
    {
      anchor: "slotted",
      body: "",
      heading: "",
      id: "slotted",
      placement: "section",
    },
  ]);
  const section = base ? designedSection(base, design, brand) : null;
  const parts: ReviewConceptElement[] = [];
  if (section?.eyebrow) {
    parts.push(words(el, section.eyebrow, 13, 600, true));
  }
  if (section?.heading) {
    parts.push(words(el, section.heading, 32, 600));
  }
  if (section?.body) {
    parts.push(words(el, section.body, 16, 400, true));
  }
  const slot = section?.slot;
  if (slot?.elements.length && slot.layout === "column") {
    // Stacked parts go straight in: one group fewer.
    parts.push(...slot.elements);
  } else if (slot?.elements.length) {
    parts.push(
      el("group", {
        group: slot,
        layerName:
          SECTION_DESIGNS.find((d) => d.id === design)?.label ?? "Section",
      })
    );
  }
  // Straight into the slot, not wrapped in one more group: groups go only
  // so deep (MAX_SLOT_DEPTH), and a wrapper would cut a design's inner parts.
  return parts;
};

/**
 * The designs that go into a slot whole: every part kept when the slot is
 * saved, within how deep groups may go. Others would lose their inner parts.
 */
export const SLOTTABLE_DESIGNS = SECTION_DESIGNS.filter((d) => {
  if (d.id === "blank") {
    return false;
  }
  const parts = sectionAsGroup(d.id);
  return (
    everyElement(cleanSlot({ elements: parts }, -1, cleanElement).elements)
      .length === everyElement(parts).length
  );
});
