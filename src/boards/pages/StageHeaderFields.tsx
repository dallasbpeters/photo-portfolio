import type { FramerValue } from "../../../config/framerComponent.js";
import { editableControls } from "../../../config/framerComponent.js";
import type { PageContentSection } from "../../../config/pageSections.js";
import { linksToContent } from "../../../config/stageHeader.js";
import { ControlField } from "./FramerControlField";
import { FramerBrandContext } from "./FramerImageField";
import { CardWidth } from "./stageCardWidth";
import { stageControls } from "./stageControls";
import type { usePageCanvas } from "./usePageCanvas";

/**
 * The Stage header's settings (stageHeader.ts): every one the Stage Menu
 * declares (src/vendor/stageMenu/controls.js), as a field.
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
  const props = section.stage ?? {};
  const fields = editableControls(stageControls());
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
  return (
    <FramerBrandContext.Provider value={editor.doc ?? null}>
      {/* A card's font Align in Phone or Tablet view is that width's own. */}
      <CardWidth.Provider value={editor.breakpoint}>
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
      </CardWidth.Provider>
    </FramerBrandContext.Provider>
  );
}
