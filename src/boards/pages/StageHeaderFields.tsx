import type { FramerValue } from "../../../config/framerComponent.js";
import { editableControls } from "../../../config/framerComponent.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import { linksToContent } from "../../../config/stageHeader.js";
import { useFramerStatus } from "../../components/review/FramerFrame";
import { ControlField } from "./FramerControlField";
import { FramerBrandContext } from "./FramerImageField";
import type { usePageCanvas } from "./usePageCanvas";

/**
 * The Stage header's settings (stageHeader.ts): every one the Stage Menu
 * declares, as a field, read from the header running on the canvas.
 */
export function StageHeaderFields({
  change,
  editor,
  section,
  sections,
}: {
  change: (patch: Partial<PageContentSection>) => void;
  editor: ReturnType<typeof usePageCanvas>;
  section: PageContentSection;
  /** The page's sections: the menu's links can point at its Content ones. */
  sections: PageContentSection[];
}) {
  const status = useFramerStatus(`stage-${section.id}`);
  const props = section.stage ?? {};
  const fields = status?.controls ? editableControls(status.controls) : [];
  const set = (name: string, value: FramerValue) =>
    change({ stage: { ...props, [name]: value } });
  const content = sections.filter((s) => s.placement === "section");
  const linkButton =
    content.length > 0 ? (
      <button
        className="page-builder__button"
        onClick={() => change({ stage: linksToContent(props, sections) })}
        type="button"
      >
        Point the menu's links at the {content.length} Content sections
      </button>
    ) : null;
  if (status?.error) {
    return <p className="page-builder__hint">{status.error}</p>;
  }
  if (fields.length === 0) {
    return (
      <>
        {linkButton}
        <p className="page-builder__hint">
          Its settings show here once the header loads on the canvas.
        </p>
      </>
    );
  }
  return (
    <FramerBrandContext.Provider value={editor.doc ?? null}>
      {linkButton}
      {fields.map(([name, control]) => (
        <ControlField
          control={control}
          key={name}
          name={name}
          onChange={(value) => set(name, value)}
          value={props[name]}
        />
      ))}
    </FramerBrandContext.Provider>
  );
}
