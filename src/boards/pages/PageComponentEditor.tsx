import { ArrowLeft, Plus } from "lucide-react";
import { stateLabel } from "../../../config/componentStates.js";
import {
  TRIGGER_LABELS,
  triggersFrom,
} from "../../../config/componentTriggers.js";
import {
  everyElement,
  MAX_SLOT_ELEMENTS,
} from "../../../config/conceptSlots.js";
import type { PageBox, PageDesign } from "../../../config/pageDesign.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { PageDesignView } from "./PageDesignView";
import { addVariant } from "./PageVariantFields";
import type { usePageCanvas } from "./usePageCanvas";
import "./PageComponentEditor.css";
import { layerText } from "../../../config/conceptKinds.js";

/** A component that is not on the page itself gets a working size. */
const FALLBACK_BOX: PageBox = { height: 240, width: 360, x: 0, y: 0 };

/**
 * The component editor: every variant of one component side by side, as
 * Framer lays them out, each drawn on its own artboard at the component's
 * size. Click an artboard to edit that variant and its interactions on the
 * right; the page's Preview plays them.
 */
export function PageComponentEditor({
  component,
  editor,
  onClose,
}: {
  component: ReviewConceptElement;
  editor: ReturnType<typeof usePageCanvas>;
  onClose: () => void;
}) {
  const { resolved, selected, setSelected } = editor;
  const group = component.group ?? { elements: [] };
  const box = {
    ...(resolved.boxes[component.id] ?? FALLBACK_BOX),
    x: 0,
    y: 0,
  };
  const names = group.elements.map(stateLabel);
  const artboard = (variant: ReviewConceptElement): PageDesign => ({
    ...resolved,
    boxes: { [variant.id]: box },
    concept: { ...resolved.concept, elements: [variant], steps: undefined },
    grid: undefined,
    height: box.height,
    width: box.width,
  });
  return (
    <div className="page-builder__component">
      <div className="page-builder__component-bar">
        <button
          className="page-builder__button"
          onClick={onClose}
          type="button"
        >
          <ArrowLeft size={14} /> Page
        </button>
        <strong>{layerText(component) || "Component"}</strong>
        <span className="page-builder__readout">
          {names.length} {names.length === 1 ? "variant" : "variants"}
        </span>
        <button
          className="page-builder__button"
          disabled={group.elements.length >= MAX_SLOT_ELEMENTS}
          onClick={() => addVariant(editor, component)}
          type="button"
        >
          <Plus size={14} /> Add variant
        </button>
      </div>
      {group.elements.length ? (
        <ol aria-label="Variants" className="page-builder__artboards">
          {group.elements.map((variant, index) => {
            const inside = everyElement([variant]).some(
              (el) => el.id === selected
            );
            return (
              <li className="page-builder__artboard" key={variant.id}>
                <button
                  aria-pressed={inside}
                  className="page-builder__artboard-label"
                  onClick={() => setSelected(variant.id)}
                  type="button"
                >
                  {names[index]}
                  {index === (group.initialState ?? 0) ? (
                    <small>Initial</small>
                  ) : null}
                </button>
                {/* biome-ignore lint/a11y/noStaticElementInteractions: the label above is the keyboard way in; this lets the artboard itself be clicked */}
                {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: as above */}
                {/* biome-ignore lint/a11y/useKeyWithClickEvents: as above */}
                <div
                  className="page-builder__artboard-frame"
                  data-selected={inside || undefined}
                  onClick={() => setSelected(variant.id)}
                  style={{ width: box.width }}
                >
                  <PageDesignView
                    page={artboard(variant)}
                    selectedChild={selected === variant.id ? null : selected}
                    stepIndex={0}
                  />
                </div>
                <ul className="page-builder__artboard-triggers">
                  {triggersFrom(group, index).map((trigger) => (
                    <li key={trigger.on}>
                      {TRIGGER_LABELS[trigger.on]} → {names[trigger.to]}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="page-builder__hint">
          This component has no variants yet. Add one to start.
        </p>
      )}
    </div>
  );
}
