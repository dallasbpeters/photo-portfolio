import { Database } from "lucide-react";
import type { PageContentSection } from "../../../../config/pageSections.js";
import type { usePageCanvas } from "../usePageCanvas";
import { sectionCmsSummary } from "./SectionCmsDialog";
import { useOpenSectionContent } from "./SectionContentHost";
import { useSiteCms } from "./SiteCms";

/**
 * One line in a section's fields saying where its content comes from, with
 * the same Section content dialog the Layers row opens. The fields below it
 * show the values, each marked with the field it reads.
 */
export function SectionContentLine({
  editor,
  section,
}: {
  editor: ReturnType<typeof usePageCanvas>;
  section: PageContentSection;
}) {
  const site = useSiteCms();
  const open = useOpenSectionContent();
  if (
    !(site && open) ||
    ["stage", "sky", "story"].includes(section.placement)
  ) {
    return null;
  }
  const summary = sectionCmsSummary(
    editor.page,
    section,
    site.content?.collections ?? []
  );
  return (
    <div className="page-builder__row">
      <span className="page-builder__hint">
        {summary ? `Content from ${summary}.` : "Content typed here."}
      </span>
      <button
        className="page-builder__button"
        onClick={() => open(section.id)}
        type="button"
      >
        <Database aria-hidden size={12} />
        {summary ? "Change" : "Connect to CMS"}
      </button>
    </div>
  );
}
