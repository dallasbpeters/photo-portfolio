import type { PageContentSection } from "../../../config/pageSections.js";
import {
  designedSection,
  SECTION_DESIGNS,
  type SectionDesignId,
} from "../../../config/sectionDesigns.js";
import { styledLikeThePage } from "../../../config/sectionShared.js";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

/** An Insert tile's value that adds a page section of one design. */
export const SECTION_INSERT = "section:";

/** The most sections a page holds. */
export const MAX_PAGE_SECTIONS = 32;

/** Every section design, as Insert tiles. */
export const sectionTiles = () =>
  SECTION_DESIGNS.map((design) => ({
    hint: "Section",
    label: design.label,
    value: `${SECTION_INSERT}${design.id}`,
  }));

/**
 * A new section at the end of the page: the page's section style, then the
 * design's words and components (config/sectionDesigns.ts).
 */
export const newSection = (
  sections: PageContentSection[],
  design: SectionDesignId,
  doc: Editor["doc"]
): PageContentSection =>
  designedSection(
    styledLikeThePage(
      {
        anchor: `section-${sections.length + 1}`,
        body: "",
        eyebrow: "",
        heading: "New section",
        href: "",
        id: crypto.randomUUID(),
        linkLabel: "",
        placement: "section",
      },
      sections
    ),
    design,
    doc
  );

/** Adds a section of the design an Insert tile names; false if not one. */
export const insertSection = (editor: Editor, value: string): boolean => {
  if (!value.startsWith(SECTION_INSERT)) {
    return false;
  }
  const id = value.slice(SECTION_INSERT.length);
  const design = SECTION_DESIGNS.find((d) => d.id === id);
  const sections = editor.page.sections ?? [];
  if (design && sections.length < MAX_PAGE_SECTIONS) {
    editor.write({
      ...editor.resolved,
      sections: [...sections, newSection(sections, design.id, editor.doc)],
    });
  }
  return true;
};
