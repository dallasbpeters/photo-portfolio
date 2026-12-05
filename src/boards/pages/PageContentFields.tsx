import { useState } from "react";
import type { PageContentSection } from "../../../config/pageSections.js";
import { styledLikeThePage } from "../../../config/sectionShared.js";
import { PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import { SectionFields } from "./SectionFields";
import { SharedSectionFields } from "./SharedSectionFields";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;
export function PageContentFields({ editor }: { editor: Editor }) {
  const sections = editor.page.sections ?? [];
  const [selected, select] = useState("");
  const section = sections.find((s) => s.id === selected) ?? sections[0];
  const save = (all: PageContentSection[]) =>
    editor.write({ ...editor.resolved, sections: all });
  return (
    <>
      {sections.length > 0 ? (
        <SharedSectionFields editor={editor} save={save} sections={sections} />
      ) : null}
      <PageSection title="Page sections">
        <button
          className="page-builder__button"
          disabled={sections.length >= 32}
          onClick={() => {
            const id = crypto.randomUUID();
            // A new section takes the page's section style.
            save([
              ...sections,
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
            ]);
            select(id);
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
