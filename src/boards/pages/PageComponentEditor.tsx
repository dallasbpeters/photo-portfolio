import { ArrowLeft, Play, Plus, RotateCcw } from "lucide-react";
import { useContext, useState } from "react";
import { stateLabel } from "../../../config/componentStates.js";
import {
  type StateTrigger,
  TRIGGER_LABELS,
  triggersFrom,
} from "../../../config/componentTriggers.js";
import {
  everyElement,
  MAX_SLOT_ELEMENTS,
} from "../../../config/conceptSlots.js";
import type { PageBox, PageDesign } from "../../../config/pageDesign.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { CanvasLayerPick } from "./CanvasVariantLayerFields";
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
function sourceLabel(variant: ReviewConceptElement, trigger: StateTrigger) {
  const el = trigger.elementId
    ? everyElement([variant]).find((e) => e.id === trigger.elementId)
    : variant;
  if (trigger.source) {
    return `${el?.canvasComponent?.layers.find((l) => l.lid === trigger.source)?.body || trigger.source} · `;
  }
  if (trigger.elementId && el) {
    return `${layerText(el) || el.kind} · `;
  }
  return "";
}
export function PageComponentEditor({
  component,
  editor,
  onClose,
}: {
  component: ReviewConceptElement;
  editor: ReturnType<typeof usePageCanvas>;
  onClose: () => void;
}) {
  const { layout, selected, setSelected } = editor;
  const [preview, setPreview] = useState<number | null>(null);
  const selection = useContext(CanvasLayerPick);
  const group = component.group ?? { elements: [] };
  const box = {
    ...(layout.boxes[component.id] ?? FALLBACK_BOX),
    x: 0,
    y: 0,
  };
  const names = group.elements.map(stateLabel);
  const selectedIndex = group.elements.findIndex((v) =>
    everyElement([v]).some((el) => el.id === selected)
  );
  const previewIndex =
    selectedIndex < 0 ? (group.initialState ?? 0) : selectedIndex;
  const inState = (index: number) => ({
    ...component,
    group: { ...group, initialState: index },
  });
  const artboard = (variant: ReviewConceptElement): PageDesign => ({
    ...layout,
    boxes: { [variant.id]: box },
    concept: { ...layout.concept, elements: [variant], steps: undefined },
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
          aria-pressed={preview !== null}
          className="page-builder__button"
          onClick={() => setPreview(preview === null ? 0 : null)}
          type="button"
        >
          <Play size={14} /> Preview component
        </button>
        <button
          className="page-builder__button"
          disabled={group.elements.length >= MAX_SLOT_ELEMENTS}
          onClick={() => addVariant(editor, component)}
          type="button"
        >
          <Plus size={14} /> Add variant
        </button>
      </div>
      {preview !== null && (
        <section
          aria-label="Component preview"
          className="page-builder__component-preview"
          style={{ width: box.width }}
        >
          <PageDesignView
            key={`${preview}:${previewIndex}`}
            page={artboard(inState(previewIndex))}
          />
          <button
            className="page-builder__button"
            onClick={() => setPreview(preview + 1)}
            type="button"
          >
            <RotateCcw size={14} /> Restart preview
          </button>
        </section>
      )}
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
                <div
                  className="page-builder__artboard-frame"
                  data-selected={inside || undefined}
                  onClickCapture={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    const target =
                      event.target instanceof Element
                        ? event.target.closest<HTMLElement>("[data-concept-id]")
                        : null;
                    const hitId = target?.dataset.conceptId;
                    const id =
                      hitId && hitId !== component.id ? hitId : variant.id;
                    setSelected(id);
                    const hit =
                      event.target instanceof Element
                        ? event.target.closest<HTMLElement>(
                            "[data-canvas-layer]"
                          )
                        : null;
                    if (hit?.dataset.canvasLayer) {
                      selection?.pick(id, hit.dataset.canvasLayer);
                    }
                  }}
                  style={{ width: box.width }}
                >
                  <PageDesignView
                    editing
                    markIds
                    page={artboard(inState(index))}
                    selectedChild={selected === variant.id ? null : selected}
                    stepIndex={0}
                  />
                </div>
                {variant.canvasComponent ? (
                  <fieldset
                    aria-label={`Artwork in ${names[index]}`}
                    className="page-builder__variants"
                  >
                    {variant.canvasComponent.layers.map((layer, i) => (
                      <button
                        aria-pressed={
                          selection?.picked?.variant === variant.id &&
                          selection.picked.lid === layer.lid
                        }
                        className="page-builder__variant"
                        key={layer.lid}
                        onClick={() => {
                          setSelected(variant.id);
                          selection?.pick(variant.id, layer.lid);
                        }}
                        type="button"
                      >
                        {layer.body || `${layer.kind} ${i + 1}`}
                      </button>
                    ))}
                  </fieldset>
                ) : null}
                {everyElement([variant]).length > 1 ? (
                  <fieldset
                    aria-label={`Layers in ${names[index]}`}
                    className="page-builder__variants"
                  >
                    {everyElement([variant])
                      .slice(1)
                      .map((child) => (
                        <button
                          aria-pressed={selected === child.id}
                          className="page-builder__variant"
                          key={child.id}
                          onClick={() => setSelected(child.id)}
                          type="button"
                        >
                          {layerText(child) || child.kind}
                        </button>
                      ))}
                  </fieldset>
                ) : null}
                <ul className="page-builder__artboard-triggers">
                  {triggersFrom(group, index).map((trigger) => (
                    <li
                      key={`${trigger.on}:${trigger.elementId ?? ""}:${trigger.source ?? ""}`}
                    >
                      {sourceLabel(variant, trigger)}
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
