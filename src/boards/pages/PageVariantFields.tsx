import { Plus, Trash2 } from "lucide-react";
import { stateLabel } from "../../../config/componentStates.js";
import {
  DEFAULT_DELAY,
  MAX_TRIGGERS,
  STATE_TRIGGERS,
  type StateTrigger,
  type StateTriggerKind,
  TRIGGER_LABELS,
  triggersFrom,
  variantOwner,
  withoutVariant,
} from "../../../config/componentTriggers.js";
import { createConceptElement } from "../../../config/conceptDefaults.js";
import {
  type ConceptSlot,
  everyElement,
  MAX_SLOT_ELEMENTS,
} from "../../../config/conceptSlots.js";
import { freshIds } from "../../../config/conceptSteps.js";
import { makeInteractive } from "../../../config/interactiveLayer.js";
import { boxOf } from "../../../config/pageDesign.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Input } from "../../components/ui/input";
import { ElementClickFields } from "./ElementClickFields";
import { PageField, PageNumber, PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";
import { VariantTiming } from "./VariantTiming";
import "./PageComponentEditor.css";

type Editor = ReturnType<typeof usePageCanvas>;

/** The stateful component the selection is, or is a variant of. */
export const selectedComponent = (
  editor: Editor,
  selected = editor.selected
) => {
  const { all } = editor;
  const element = all.find((el) => el.id === selected);
  if (element?.group?.stateful) {
    return { component: element, index: null };
  }
  const direct = variantOwner(all, selected);
  if (direct) {
    return direct;
  }
  for (const component of [...all].reverse()) {
    if (!component.group?.stateful) {
      continue;
    }
    const index = component.group.elements.findIndex((v) =>
      everyElement([v]).some((el) => el.id === selected)
    );
    if (index >= 0) {
      return { component, index };
    }
  }
  return null;
};

/** One change to a component's variants and triggers, as one undo step. */
const componentPatch =
  (editor: Editor, component: ReviewConceptElement) =>
  (patch: Partial<ConceptSlot>) => {
    const group = component.group ?? { elements: [] };
    editor.patchElement({ group: { ...group, ...patch } }, false, component.id);
  };

/** Where the initial variant lands once variant `removed` is gone. */
const initialAfter = (initial: number, removed: number) => {
  if (initial === removed) {
    return 0;
  }
  return initial > removed ? initial - 1 : initial;
};

/** A copy of the selected variant, or the last, named for its place, as Framer adds one. */
export const addVariant = (editor: Editor, component: ReviewConceptElement) => {
  const group = component.group ?? { elements: [] };
  if (group.elements.length >= MAX_SLOT_ELEMENTS) {
    return;
  }
  const source =
    group.elements.find((v) =>
      everyElement([v]).some((child) => child.id === editor.selected)
    ) ?? group.elements.at(-1);
  const variant = {
    ...(source ? freshIds(source) : createConceptElement("text")),
    stateName: group.elements.length
      ? `Variant ${group.elements.length + 1}`
      : "Default",
  };
  editor.patchElement(
    { group: { ...group, elements: [...group.elements, variant] } },
    false,
    component.id
  );
  editor.setSelected(variant.id);
};

function TriggerRow({
  names,
  onChange,
  onRemove,
  trigger,
  used,
}: {
  names: string[];
  onChange: (next: StateTrigger) => void;
  onRemove: () => void;
  trigger: StateTrigger;
  used: StateTriggerKind[];
}) {
  const label = TRIGGER_LABELS[trigger.on];
  return (
    <div className="page-builder__trigger">
      <PageSelect
        label="Trigger"
        onChange={(on) =>
          onChange({
            ...trigger,
            delay: on === "delay" ? DEFAULT_DELAY : undefined,
            on: on as StateTriggerKind,
          })
        }
        options={STATE_TRIGGERS.filter(
          (kind) => kind === trigger.on || !used.includes(kind)
        ).map((kind) => ({ label: TRIGGER_LABELS[kind], value: kind }))}
        value={trigger.on}
      />
      <PageSelect
        label={`${label} goes to`}
        onChange={(to) => onChange({ ...trigger, to: Number(to) })}
        options={names
          .map((name, index) => ({ label: name, value: String(index) }))
          .filter((option) => Number(option.value) !== trigger.from)}
        value={String(trigger.to)}
      />
      <VariantTiming onChange={onChange} trigger={trigger} />
      <button
        aria-label={`Remove ${label.toLowerCase()} interaction`}
        className="page-builder__icon-button"
        onClick={onRemove}
        type="button"
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

/** Every variant is drawn at its component's size, so a variant edits that. */
function ComponentSize({
  component,
  editor,
}: {
  component: ReviewConceptElement;
  editor: Editor;
}) {
  const index = editor.elements.findIndex((el) => el.id === component.id);
  if (index < 0) {
    return null;
  }
  const box =
    editor.layout.boxes[component.id] ??
    boxOf(editor.layout, component.id, index);
  return (
    <div className="page-builder__numbers">
      {(["width", "height"] as const).map((field) => (
        <PageNumber
          key={field}
          label={`Component ${field}`}
          min={1}
          onChange={(value) =>
            editor.setBox(component.id, { ...box, [field]: value })
          }
          value={box[field]}
        />
      ))}
    </div>
  );
}

/**
 * For a plain layer on the page (a canvas component, a button, an image):
 * one click gives it states, Default and Hover, so it can react.
 */
function MakeInteractive({
  editor,
  onEdit,
}: {
  editor: Editor;
  onEdit?: (id: string, variantId?: string) => void;
}) {
  const { box, element, elements } = editor;
  if (!(element && box) || element.group?.stateful) {
    return null;
  }
  const create = (preset: "hover" | "custom") => {
    const next = makeInteractive(element, box, preset);
    const selected = next.group?.elements[1]?.id ?? next.id;
    editor.reorderLayers(
      elements.map((el) => (el.id === element.id ? next : el))
    );
    if (preset === "custom" && onEdit) {
      onEdit(next.id, selected);
    } else {
      editor.setSelected(selected);
    }
  };
  return (
    <PageSection title="Variants">
      <div className="page-builder__row">
        <button
          className="page-builder__button"
          onClick={() => create("custom")}
          type="button"
        >
          <Plus size={14} /> Create variants
        </button>
        <button
          className="page-builder__button"
          onClick={() => create("hover")}
          type="button"
        >
          <Plus size={14} /> Add hover state
        </button>
      </div>
    </PageSection>
  );
}

/**
 * Variants and their triggers, for a stateful component or one of its
 * variants: Framer's variant list and Interactions panel.
 */
export function PageVariantFields({
  editor,
  onEdit,
}: {
  editor: Editor;
  /** Opens the component editor; absent while it is already open. */
  onEdit?: (id: string, variantId?: string) => void;
}) {
  const found = selectedComponent(editor);
  if (!found) {
    return <MakeInteractive editor={editor} onEdit={onEdit} />;
  }
  const { component, index } = found;
  const change = componentPatch(editor, component);
  const group = component.group ?? { elements: [] };
  const names = group.elements.map(stateLabel);
  const initial = group.initialState ?? 0;
  const triggers = group.triggers ?? [];
  const variant = index === null ? null : group.elements[index];
  const own =
    index === null
      ? []
      : triggersFrom(group, index).filter(
          (rule) => !(rule.source || rule.elementId)
        );
  const replace = (from: StateTrigger, next: StateTrigger | null) =>
    change({
      triggers: [
        ...triggers.filter((t) => t !== from),
        ...(next ? [next] : []),
      ],
    });
  const addTrigger = () => {
    if (index === null) {
      return;
    }
    const on = STATE_TRIGGERS.find((kind) => !own.some((t) => t.on === kind));
    if (!on) {
      return;
    }
    change({
      triggers: [
        ...triggers,
        {
          ...(on === "delay" ? { delay: DEFAULT_DELAY } : {}),
          from: index,
          on,
          to: index === 0 ? 1 : 0,
        },
      ],
    });
  };
  return (
    <>
      {variant &&
        index !== null &&
        editor.element &&
        editor.element.id !== variant.id && (
          <ElementClickFields
            editor={editor}
            element={editor.element}
            index={index}
            owner={component}
          />
        )}
      <PageSection title="Variants">
        {onEdit ? (
          <button
            className="page-builder__button"
            onClick={() => onEdit(component.id)}
            type="button"
          >
            Edit component
          </button>
        ) : null}
        <div className="page-builder__variants">
          {group.elements.map((item, i) => (
            <button
              aria-pressed={i === index}
              className="page-builder__variant"
              key={item.id}
              onClick={() => editor.setSelected(item.id)}
              type="button"
            >
              <span>{names[i]}</span>
              {i === initial ? <small>Initial</small> : null}
            </button>
          ))}
        </div>
        <button
          className="page-builder__button"
          disabled={group.elements.length >= MAX_SLOT_ELEMENTS}
          onClick={() => addVariant(editor, component)}
          type="button"
        >
          <Plus size={14} /> Add variant
        </button>
      </PageSection>
      {variant && index !== null ? (
        <PageSection title="Variant">
          <PageField label="Name">
            <Input
              aria-label="Variant name"
              maxLength={64}
              onChange={(event) =>
                change({
                  elements: group.elements.map((el) =>
                    el.id === variant.id
                      ? { ...el, stateName: event.target.value }
                      : el
                  ),
                })
              }
              placeholder={names[index]}
              size="sm"
              tone="board"
              value={variant.stateName ?? ""}
            />
          </PageField>
          <div className="page-builder__row">
            <button
              className="page-builder__button"
              disabled={index === initial}
              onClick={() => change({ initialState: index })}
              type="button"
            >
              Make initial
            </button>
            <button
              className="page-builder__button"
              disabled={group.elements.length < 2}
              onClick={() => {
                change({
                  elements: group.elements.filter((el) => el.id !== variant.id),
                  initialState: initialAfter(initial, index),
                  triggers: withoutVariant(triggers, index),
                });
                editor.setSelected(component.id);
              }}
              type="button"
            >
              Remove variant
            </button>
          </div>
          <ComponentSize component={component} editor={editor} />
          <h3 className="page-builder__subhead">Interactions</h3>
          {own.length ? (
            own.map((trigger) => (
              <TriggerRow
                key={trigger.on}
                names={names}
                onChange={(next) => replace(trigger, next)}
                onRemove={() => replace(trigger, null)}
                trigger={trigger}
                used={own.map((t) => t.on)}
              />
            ))
          ) : (
            <p className="page-builder__hint">
              Nothing moves this variant yet.
            </p>
          )}
          <button
            className="page-builder__button"
            disabled={
              group.elements.length < 2 ||
              own.length >= STATE_TRIGGERS.length ||
              triggers.length >= MAX_TRIGGERS
            }
            onClick={addTrigger}
            type="button"
          >
            <Plus size={14} /> Add interaction
          </button>
        </PageSection>
      ) : null}
    </>
  );
}
