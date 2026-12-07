import type { ConceptSlot } from "./conceptSlots.js";
import {
  applyConceptStyles,
  type ConceptStyle,
  styleElement,
} from "./conceptStyle.js";
import type { PageDesign } from "./pageDesign.js";
import type { PageContentSection } from "./pageSections.js";

/**
 * A page drawn with its kit's component styles as they are now: the canvas's
 * elements, and the components in every section's slot and every Story
 * chapter's. A component linked to a kit style (styleId) follows every
 * change to that style, wherever the page is drawn — the builder, the
 * board's frame, the published page and the exported site — with no need
 * to pick the style again.
 */

const styledSlot = (
  slot: ConceptSlot | undefined,
  styles: ConceptStyle[]
): ConceptSlot | undefined =>
  slot
    ? {
        ...slot,
        elements: slot.elements.map((element) => styleElement(element, styles)),
      }
    : slot;

export const styledSections = (
  sections: PageContentSection[] | undefined,
  styles: ConceptStyle[]
): PageContentSection[] | undefined =>
  styles.length === 0 || !sections
    ? sections
    : sections.map((section) => ({
        ...section,
        ...(section.slot ? { slot: styledSlot(section.slot, styles) } : {}),
        ...(section.story
          ? {
              story: {
                ...section.story,
                chapters: section.story.chapters.map((chapter) =>
                  chapter.slot
                    ? { ...chapter, slot: styledSlot(chapter.slot, styles) }
                    : chapter
                ),
              },
            }
          : {}),
      }));

export const styledPage = (
  page: PageDesign,
  styles: ConceptStyle[]
): PageDesign =>
  styles.length === 0
    ? page
    : {
        ...page,
        concept: applyConceptStyles([page.concept], styles)[0] ?? page.concept,
        ...(page.sections
          ? { sections: styledSections(page.sections, styles) }
          : {}),
      };
