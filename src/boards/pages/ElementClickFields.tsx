import { stateLabel } from "../../../config/componentStates.js";
import {
  MAX_TRIGGERS,
  type StateTrigger,
} from "../../../config/componentTriggers.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";
import { VariantTiming } from "./VariantTiming";
export function ElementClickFields({
  editor,
  owner,
  index,
  element,
}: {
  editor: ReturnType<typeof usePageCanvas>;
  owner: ReviewConceptElement;
  index: number;
  element: ReviewConceptElement;
}) {
  const { group } = owner;
  if (!group) {
    return null;
  }
  const rules = group.triggers ?? [];
  const rule = rules.find(
    (r) =>
      r.from === index &&
      r.on === "click" &&
      r.elementId === element.id &&
      !r.source
  );
  const change = (next?: StateTrigger) =>
    editor.patchElement(
      {
        group: {
          ...group,
          triggers: [
            ...rules.filter((r) => r !== rule),
            ...(next ? [next] : []),
          ],
        },
      },
      false,
      owner.id
    );
  return (
    <PageSection title="Element interaction">
      <PageSelect
        label="Element click switches to"
        onChange={(value) => {
          if (value === "none") {
            change();
          } else if (rule || rules.length < MAX_TRIGGERS) {
            change({
              ...rule,
              elementId: element.id,
              from: index,
              on: "click",
              to: Number(value),
            });
          }
        }}
        options={[
          { label: "No action", value: "none" },
          ...group.elements.flatMap((el, i) =>
            i === index ? [] : [{ label: stateLabel(el, i), value: String(i) }]
          ),
        ]}
        value={rule ? String(rule.to) : "none"}
      />
      {rule && <VariantTiming layer onChange={change} trigger={rule} />}
    </PageSection>
  );
}
