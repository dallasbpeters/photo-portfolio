import { type ConceptSlot, everyElement, mapChildren } from "./conceptSlots.js";
import type { PageContentSection } from "./pageSections.js";
import type { ReviewConceptElement } from "./reviewConcept.js";
import { mapStageElements } from "./sanityElements.js";

type Visit = (element: ReviewConceptElement) => ReviewConceptElement;

/**
 * A section with each top element it holds visited: its slot's, each Story
 * chapter's slot's, and the Stage header's slots (the menu's and each
 * card's). The visit goes deeper itself (mapChildren).
 */
export const mapSectionElements = (
  section: PageContentSection,
  visit: Visit
): PageContentSection => {
  let next = mapStageElements(section, visit);
  if (next.headingSlot) {
    next = {
      ...next,
      headingSlot: {
        ...next.headingSlot,
        elements: next.headingSlot.elements.map(visit),
      },
    };
  }
  if (next.slot) {
    next = {
      ...next,
      slot: { ...next.slot, elements: next.slot.elements.map(visit) },
    };
  }
  if (next.story) {
    next = {
      ...next,
      story: {
        ...next.story,
        chapters: next.story.chapters.map((chapter) =>
          mapChapterSlots(chapter, visit)
        ),
      },
    };
  }
  return next;
};

/** A chapter with each component in its slot and heading slot visited. */
const mapChapterSlots = <
  C extends { headingSlot?: ConceptSlot; slot?: ConceptSlot },
>(
  chapter: C,
  visit: Visit
): C => ({
  ...chapter,
  ...(chapter.slot
    ? { slot: { ...chapter.slot, elements: chapter.slot.elements.map(visit) } }
    : {}),
  ...(chapter.headingSlot
    ? {
        headingSlot: {
          ...chapter.headingSlot,
          elements: chapter.headingSlot.elements.map(visit),
        },
      }
    : {}),
});

/** The element with this id, wherever in the page's sections it sits. */
export const findSectionElement = (
  sections: PageContentSection[],
  id: string
): ReviewConceptElement | null => {
  let found: ReviewConceptElement | null = null;
  const visit: Visit = (element) => {
    if (element.id === id) {
      found = element;
    }
    return mapChildren(element, visit);
  };
  for (const section of sections) {
    mapSectionElements(section, visit);
  }
  return found;
};

/** The sections with one element, wherever it sits, changed. */
export const patchSectionElement = (
  sections: PageContentSection[],
  id: string,
  change: (element: ReviewConceptElement) => ReviewConceptElement
): PageContentSection[] => {
  const visit: Visit = (element) =>
    element.id === id ? change(element) : mapChildren(element, visit);
  return sections.map((section) => mapSectionElements(section, visit));
};

/**
 * The element that holds this one (a card holding its text), wherever in
 * the page's sections it sits; null when it sits straight in a section.
 */
export const findSectionParent = (
  sections: PageContentSection[],
  id: string
): ReviewConceptElement | null => {
  let found: ReviewConceptElement | null = null;
  const visit =
    (parent: ReviewConceptElement | null): Visit =>
    (element) => {
      if (element.id === id) {
        found = parent;
      }
      return mapChildren(element, visit(element));
    };
  for (const section of sections) {
    mapSectionElements(section, visit(null));
  }
  return found;
};

/** Every element's id in the page's sections, however deep it sits. */
export const sectionElementIds = (sections: PageContentSection[]): string[] => {
  const tops: ReviewConceptElement[] = [];
  for (const section of sections) {
    mapSectionElements(section, (element) => {
      tops.push(element);
      return element;
    });
  }
  return everyElement(tops).map((element) => element.id);
};
