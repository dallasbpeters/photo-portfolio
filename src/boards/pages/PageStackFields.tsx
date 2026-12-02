import { ArrowDown, ArrowRight, LayoutGrid } from "lucide-react";
import type {
  ConceptSlot,
  ConceptSlotLayout,
} from "../../../config/conceptSlots.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { SlotLayoutControls } from "../../components/admin/ConceptSlotFields";
import { PageSection } from "./PageSection";

const DIRECTIONS: {
  icon: typeof ArrowDown;
  label: string;
  value: ConceptSlotLayout;
}[] = [
  { icon: ArrowDown, label: "Vertical", value: "column" },
  { icon: ArrowRight, label: "Horizontal", value: "row" },
  { icon: LayoutGrid, label: "Grid", value: "grid" },
];

const notDirection = (field: string) => field !== "layout";

/**
 * A group's stack, as Framer's Stack section sets it, right under its size:
 * direction, then distribute and align, wrap, gap and padding.
 */
export function PageStackFields({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  if (element.kind !== "group") {
    return null;
  }
  const group: ConceptSlot = element.group ?? { elements: [] };
  const layout = group.layout ?? "column";
  const set = (patch: Partial<ConceptSlot>) =>
    onChange({ group: { ...group, ...patch } });
  return (
    <PageSection title="Stack">
      <fieldset className="page-builder__stack-direction">
        <legend>Direction</legend>
        {DIRECTIONS.map(({ icon: Icon, label, value }) => (
          <button
            aria-label={label}
            aria-pressed={layout === value}
            className="page-builder__button"
            key={value}
            onClick={() => set({ layout: value })}
            title={label}
            type="button"
          >
            <Icon aria-hidden size={14} />
          </button>
        ))}
      </fieldset>
      <div className="review-concepts__group-fields page-builder__stack-fields">
        <SlotLayoutControls
          group
          label="Stack"
          layout={layout}
          onChange={set}
          showSlotProp={notDirection}
          slot={group}
        />
      </div>
    </PageSection>
  );
}
