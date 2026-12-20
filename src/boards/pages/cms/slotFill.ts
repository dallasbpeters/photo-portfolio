import type { CmsList, PageCms } from "../../../../config/cmsBinding.js";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import type { ConceptSlot } from "../../../../config/conceptSlots.js";
import type { PageContentSection } from "../../../../config/pageSections.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import { patchSectionElement } from "../../../../config/sectionElements.js";
import type { usePageCanvas } from "../usePageCanvas";
import { withList } from "./cmsEdit";

/**
 * A slot repeated from the CMS, as Framer's Collection List fills a stack:
 * its first component becomes the template, repeated once per item, laid
 * out as the slot laid its components. Shared by the section's Content
 * dialog (Layers) and a Story chapter's fields.
 */

type Editor = ReturnType<typeof usePageCanvas>;
type Connect = (cms: PageCms | undefined) => PageCms | undefined;

/** The page's sections with one slot (found by its first component) replaced. */
const withSlot = (
  sections: PageContentSection[],
  slot: ConceptSlot,
  next: ConceptSlot
): PageContentSection[] => {
  const first = slot.elements[0]?.id;
  const swap = (s?: ConceptSlot) => (s?.elements[0]?.id === first ? next : s);
  return sections.map((section) => ({
    ...section,
    ...(section.slot ? { slot: swap(section.slot) } : {}),
    ...(section.story
      ? {
          story: {
            ...section.story,
            chapters: section.story.chapters.map((chapter) =>
              chapter.slot ? { ...chapter, slot: swap(chapter.slot) } : chapter
            ),
          },
        }
      : {}),
  }));
};

/** The list a slot is filled with, when it is: its one group's list. */
export const slotList = (editor: Editor, slot: ConceptSlot): CmsList | null => {
  const [first] = slot.elements;
  const list = first ? editor.page.cms?.lists[first.id] : undefined;
  return slot.elements.length === 1 && list ? list : null;
};

/** Repeat the slot's first component for a list's items (or set the list). */
export const fillSlot = (
  editor: Editor,
  slot: ConceptSlot,
  list: CmsList,
  connect: Connect = (c) => c
) => {
  const [first] = slot.elements;
  if (!first) {
    return;
  }
  const sections = editor.page.sections ?? [];
  if (slotList(editor, slot)) {
    // Already repeated: only its list (and connections) change.
    const cms = connect(withList(editor.resolved.cms, first.id, list));
    editor.write({ ...editor.resolved, ...(cms ? { cms } : {}) });
    return;
  }
  const group = createConceptElement("group", editor.doc);
  const holder: ReviewConceptElement = {
    ...group,
    group: {
      ...(group.group ?? { elements: [] }),
      align: slot.align,
      columnMin: slot.columnMin,
      columns: slot.columns,
      elements: [first],
      gap: slot.gap,
      layout: slot.layout,
      wrap: slot.wrap,
    },
    layoutItem: { width: { mode: "fill" } },
  };
  const cms = connect(withList(editor.resolved.cms, group.id, list));
  editor.write({
    ...editor.resolved,
    ...(cms ? { cms } : {}),
    // The slot holds the list alone, stacked, so a grid of copies isn't
    // squeezed in one cell.
    sections: withSlot(sections, slot, {
      ...slot,
      elements: [holder],
      layout: "column",
    }),
  });
};

/** Back by hand: the template alone, laid out as the list laid it. */
export const unfillSlot = (editor: Editor, slot: ConceptSlot) => {
  const [first] = slot.elements;
  const template = first?.group?.elements[0];
  if (!(first && template && slotList(editor, slot))) {
    return;
  }
  const cms = withList(editor.resolved.cms, first.id, null);
  editor.write({
    ...editor.resolved,
    ...(cms ? { cms } : {}),
    sections: withSlot(editor.page.sections ?? [], slot, {
      ...slot,
      align: first.group?.align,
      columnMin: first.group?.columnMin,
      columns: first.group?.columns,
      elements: [template],
      gap: first.group?.gap,
      layout: first.group?.layout,
      wrap: first.group?.wrap,
    }),
  });
};

/**
 * Repeat a group inside a section for a list's items: its first component
 * is the template, as a slot's is, and the group keeps its own layout (its
 * grid, its gap). The cards designed after the first give way to the items.
 */
export const fillGroup = (
  editor: Editor,
  group: ReviewConceptElement,
  list: CmsList,
  connect: Connect = (c) => c
) => {
  const listed = Boolean(editor.page.cms?.lists[group.id]);
  const cms = connect(withList(editor.resolved.cms, group.id, list));
  editor.write({
    ...editor.resolved,
    ...(cms ? { cms } : {}),
    ...(listed
      ? {}
      : {
          sections: patchSectionElement(
            editor.page.sections ?? [],
            group.id,
            (el) =>
              el.group
                ? {
                    ...el,
                    group: {
                      ...el.group,
                      elements: el.group.elements.slice(0, 1),
                    },
                  }
                : el
          ),
        }),
  });
};

/** A group back by hand: its template stays, read from the CMS no more. */
export const unfillGroup = (editor: Editor, group: ReviewConceptElement) => {
  const cms = withList(editor.resolved.cms, group.id, null);
  editor.write({ ...editor.resolved, ...(cms ? { cms } : {}) });
};
