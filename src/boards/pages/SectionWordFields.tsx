import type { PageContentSection } from "../../../config/pageSections.js";
import { SectionFieldCms } from "./cms/SectionFieldCms";
import { SiteLinkSelect } from "./cms/SiteLinkSelect";
import { DraftField } from "./PageSiteFields";
import { SectionTextField } from "./SectionTextField";
import type { usePageCanvas } from "./usePageCanvas";
import { intoSection, useWriteForPage } from "./useWriteForPage";
import { WriteForPage } from "./WriteForPage";

/**
 * What a section says and where it goes: its eyebrow, heading, body and
 * link, each typed here or read from the CMS. Content mode shows these;
 * Design mode leaves them out, so a page's words can't change with its look.
 */
export function SectionWordFields({
  change,
  editor,
  section,
  sections,
}: {
  change: (patch: Partial<PageContentSection>) => void;
  editor: ReturnType<typeof usePageCanvas>;
  section: PageContentSection;
  sections: PageContentSection[];
}) {
  const writer = useWriteForPage(editor);
  return (
    <>
      <div className="stage-cms">
        <DraftField
          label="Eyebrow"
          onCommit={(eyebrow) => change({ eyebrow })}
          value={section.eyebrow}
        />
        <SectionFieldCms editor={editor} part="eyebrow" section={section} />
      </div>
      <div className="stage-cms">
        <DraftField
          label="Section heading"
          onCommit={(heading) => change({ heading })}
          value={section.heading}
        />
        <SectionFieldCms editor={editor} part="heading" section={section} />
      </div>
      <div className="stage-cms">
        <SectionTextField
          key={section.id}
          save={(body) => change({ body })}
          value={section.body}
        />
        <SectionFieldCms editor={editor} part="body" section={section} />
      </div>
      <div className="stage-cms">
        <DraftField
          label="Link text"
          onCommit={(linkLabel) => change({ linkLabel })}
          value={section.linkLabel}
        />
        <SectionFieldCms editor={editor} part="linkLabel" section={section} />
      </div>
      <div className="stage-cms">
        <DraftField
          label="Link destination"
          onCommit={(href) => change({ href })}
          value={section.href}
        />
        <SectionFieldCms editor={editor} part="link" section={section} />
      </div>
      <SiteLinkSelect
        label="Or link to a page or CMS item"
        onChange={(href) => change({ href: href ?? "" })}
        value={section.href}
      />
      <WriteForPage
        busy={writer.busy}
        onWrite={(note) => {
          const at = sections.findIndex((s) => s.id === section.id);
          void writer.write(
            section,
            { after: sections.slice(at + 1), before: sections.slice(0, at) },
            intoSection(section.id),
            "",
            note
          );
        }}
      />
    </>
  );
}
