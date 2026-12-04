import type { FramerValue } from "../../../config/framerComponent.js";
import { editableControls } from "../../../config/framerComponent.js";
import type { PageContentSection } from "../../../config/pageSections.js";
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
}: {
  change: (patch: Partial<PageContentSection>) => void;
  editor: ReturnType<typeof usePageCanvas>;
  section: PageContentSection;
}) {
  const status = useFramerStatus(`stage-${section.id}`);
  const props = section.stage ?? {};
  const fields = status?.controls ? editableControls(status.controls) : [];
  const set = (name: string, value: FramerValue) =>
    change({ stage: { ...props, [name]: value } });
  if (status?.error) {
    return <p className="page-builder__hint">{status.error}</p>;
  }
  if (fields.length === 0) {
    return (
      <p className="page-builder__hint">
        Its settings show here once the header loads on the canvas.
      </p>
    );
  }
  return (
    <FramerBrandContext.Provider value={editor.doc ?? null}>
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
