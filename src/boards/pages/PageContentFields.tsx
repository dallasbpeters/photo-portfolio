import { useState } from "react";
import type { PageContentSection } from "../../../config/pageSections.js";
import {
  designedSection,
  SECTION_DESIGNS,
  type SectionDesignId,
} from "../../../config/sectionDesigns.js";
import { styledLikeThePage } from "../../../config/sectionShared.js";
import { PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import { SectionFields } from "./SectionFields";
import { SharedSectionFields } from "./SharedSectionFields";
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
          disabled={sections.length >= 32 || writer.busy}
          onClick={() => {
            const id = crypto.randomUUID();
            // A new section takes the page's section style, then the
            // design's words and components (config/sectionDesigns.ts).
            const made = designedSection(
              styledLikeThePage(
                {
                  anchor: `section-${sections.length + 1}`,
                  body: "",
                  eyebrow: "",
                  heading: "New section",
                  href: "",
                  id,
                  linkLabel: "",
                  placement: "section",
                },
                sections
              ),
              design,
              editor.doc
            );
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
