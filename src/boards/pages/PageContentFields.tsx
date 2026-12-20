import { useState } from "react";
import type { PageContentSection } from "../../../config/pageSections.js";
import {
  SECTION_DESIGNS,
  type SectionDesignId,
} from "../../../config/sectionDesigns.js";
import { PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import { SharedSectionFields } from "./SharedSectionFields";
import { MAX_PAGE_SECTIONS, newSection } from "./sectionInsert";
import { useSectionSelection } from "./sectionSelection";
import type { usePageCanvas } from "./usePageCanvas";
import { intoSection, useWriteForPage } from "./useWriteForPage";

type Editor = ReturnType<typeof usePageCanvas>;
export function PageContentFields({ editor }: { editor: Editor }) {
  const sections = editor.page.sections ?? [];
  const { setPick } = useSectionSelection();
  const [design, setDesign] = useState<SectionDesignId>("blank");
  const writer = useWriteForPage(editor);
  const save = (all: PageContentSection[]) =>
    editor.write({ ...editor.resolved, sections: all });
  return (
    <>
      {sections.length > 0 ? (
        <SharedSectionFields editor={editor} save={save} sections={sections} />
      ) : null}
      <PageSection title="Page sections">
        <PageSelect
          label="New section design"
          onChange={(value) => setDesign(value as SectionDesignId)}
          options={SECTION_DESIGNS.map((d) => ({
            label: d.label,
            value: d.id,
          }))}
          value={design}
        />
        <button
          className="page-builder__button"
          disabled={sections.length >= MAX_PAGE_SECTIONS || writer.busy}
          onClick={() => {
            const made = newSection(sections, design, editor.doc);
            const { id } = made;
            save([...sections, made]);
            const select = () => setPick({ id, x: 0, y: 0 });
            if (design === "blank") {
              select();
              return;
            }
            // Then its sample words, rewritten for this brand and page, and
            // then it opens: opening it first would close this panel, and
            // with it the writer waiting for the words.
            void writer
              .write(
                made,
                { after: [], before: sections },
                intoSection(id),
                SECTION_DESIGNS.find((d) => d.id === design)?.label ?? ""
              )
              .finally(select);
          }}
          type="button"
        >
          Add page section
        </button>
        {sections.length ? (
          <p className="page-builder__hint">
            To edit a section, click it on the canvas or in Layers.
          </p>
        ) : null}
      </PageSection>
    </>
  );
}
