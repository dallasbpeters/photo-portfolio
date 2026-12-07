import { useState } from "react";
import type { PageContentSection } from "../../../config/pageSections.js";
import {
  SECTION_DESIGNS,
  type SectionDesignId,
} from "../../../config/sectionDesigns.js";
import { PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import { SectionFields } from "./SectionFields";
import { SharedSectionFields } from "./SharedSectionFields";
import { MAX_PAGE_SECTIONS, newSection } from "./sectionInsert";
import type { usePageCanvas } from "./usePageCanvas";
import { intoSection, useWriteForPage } from "./useWriteForPage";

type Editor = ReturnType<typeof usePageCanvas>;
export function PageContentFields({ editor }: { editor: Editor }) {
  const sections = editor.page.sections ?? [];
  const [selected, select] = useState("");
  const [design, setDesign] = useState<SectionDesignId>("blank");
  const writer = useWriteForPage(editor);
  const section = sections.find((s) => s.id === selected) ?? sections[0];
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
            select(id);
            // Then its sample words, rewritten for this brand and page.
            if (design !== "blank") {
              void writer.write(
                made,
                { after: [], before: sections },
                intoSection(id),
                SECTION_DESIGNS.find((d) => d.id === design)?.label ?? ""
              );
            }
          }}
          type="button"
        >
          Add page section
        </button>
        {section ? (
          <>
            <PageSelect
              label="Edit section"
              onChange={select}
              options={sections.map((s) => ({
                label: s.heading || s.anchor,
                value: s.id,
              }))}
              value={section.id}
            />
            <SectionFields
              editor={editor}
              save={save}
              section={section}
              sections={sections}
            />
          </>
        ) : null}
      </PageSection>
    </>
  );
}
