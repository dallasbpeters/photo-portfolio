import { Plus, X } from "lucide-react";
import { useId } from "react";
import {
  stateNames,
  usesNamedStates,
} from "../../../config/componentStates.js";
import { everyElement } from "../../../config/conceptSlots.js";
import {
  ACTION_NAMES,
  INTERACTION_ACTIONS,
  INTERACTION_TRIGGERS,
  type InteractionAction,
  type InteractionTrigger,
  MAX_INTERACTIONS,
  type PageInteraction,
  type PageInteractions,
  TRIGGER_NAMES,
} from "../../../config/pageInteractions.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Checkbox } from "../../components/ui/checkbox";
import { newItemId } from "../io/newItemId";
import { PageNumber, PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";
import "./PageComponentEditor.css";
import { layerText } from "../../../config/conceptKinds.js";

type Editor = ReturnType<typeof usePageCanvas>;

/** A layer's variant names: its own, or those of the component it holds. */
export const variantNamesOf = (layer: ReviewConceptElement | undefined) => {
  const component =
    layer &&
    everyElement([layer]).find(
      (el) => el.group?.stateful && usesNamedStates(el.group)
    );
  return component?.group ? stateNames(component.group) : [];
};

/** Whether a layer is one of a stateful component's variants. */
const isVariant = (layers: ReviewConceptElement[], id: string) =>
  layers.some(
    (layer) =>
      layer.group?.stateful && layer.group.elements.some((el) => el.id === id)
  );

const layerName = (layer: ReviewConceptElement) =>
  layerText(layer) || layer.kind;

function Rule({
  layers,
  onChange,
  onRemove,
  rule,
  source,
}: {
  layers: ReviewConceptElement[];
  onChange: (next: PageInteraction) => void;
  onRemove: () => void;
  rule: PageInteraction;
  source: string;
}) {
  const target = layers.find((layer) => layer.id === rule.target);
  const variants = variantNamesOf(target);
  const needsVariants = rule.action === "variant" || rule.action === "next";
  const set = (patch: Partial<PageInteraction>) =>
    onChange({ ...rule, ...patch });
  return (
    <div className="page-builder__interaction">
      <div className="page-builder__interaction-head">
        <PageSelect
          label="When"
          onChange={(on) => set({ on: on as InteractionTrigger })}
          options={INTERACTION_TRIGGERS.map((on) => ({
            label: TRIGGER_NAMES[on],
            value: on,
          }))}
          value={rule.on}
        />
        <button
          aria-label="Remove interaction"
          className="page-builder__icon-button"
          onClick={onRemove}
          type="button"
        >
          <X size={14} />
        </button>
      </div>
      <PageSelect
        label="Do"
        onChange={(action) =>
          set({
            action: action as InteractionAction,
            variant: action === "variant" ? (rule.variant ?? 0) : undefined,
          })
        }
        options={INTERACTION_ACTIONS.map((action) => ({
          label: ACTION_NAMES[action],
          value: action,
        }))}
        value={rule.action}
      />
      <PageSelect
        label="Layer"
        onChange={(id) => set({ target: id, variant: 0 })}
        options={layers.map((layer) => ({
          label:
            layer.id === source
              ? `This layer (${layerName(layer)})`
              : layerName(layer),
          value: layer.id,
        }))}
        value={rule.target}
      />
      {needsVariants && variants.length > 1 && rule.action === "variant" ? (
        <PageSelect
          label="Variant"
          onChange={(value) => set({ variant: Number(value) })}
          options={variants.map((name, index) => ({
            label: name,
            value: String(index),
          }))}
          value={String(Math.min(rule.variant ?? 0, variants.length - 1))}
        />
      ) : null}
      {needsVariants && variants.length < 2 ? (
        <p className="page-builder__hint">
          That layer has no variants. Pick a component with variants, or give
          this one some.
        </p>
      ) : null}
      <div className="page-builder__row">
        <PageNumber
          label="Delay (ms)"
          max={30_000}
          onChange={(delay) => set({ delay: delay || undefined })}
          value={rule.delay ?? 0}
        />
        <PageNumber
          label="Duration (ms)"
          max={2000}
          onChange={(duration) => set({ duration })}
          value={rule.duration ?? 200}
        />
      </div>
    </div>
  );
}

/**
 * The selected layer's interactions: what each trigger on it does, and to
 * which layer. Preview plays them; so does the published site.
 */
export function PageInteractionFields({ editor }: { editor: Editor }) {
  // Any layer, a group's included: each link in a nav reacts on its own.
  const { all: elements, resolved, selected, write } = editor;
  const hiddenId = useId();
  const source = elements.find((el) => el.id === selected);
  // A variant moves by its component's own triggers (Variants), not these.
  if (!source || isVariant(elements, source.id)) {
    return null;
  }
  const current: PageInteractions = resolved.interactions ?? { rules: [] };
  const mine = current.rules.filter((rule) => rule.source === source.id);
  const save = (next: PageInteractions) =>
    write({
      ...resolved,
      interactions: next.rules.length || next.hidden?.length ? next : undefined,
    });
  const replace = (id: string, rule: PageInteraction | null) =>
    save({
      ...current,
      rules: current.rules.flatMap((each) => {
        if (each.id !== id) {
          return [each];
        }
        return rule ? [rule] : [];
      }),
    });
  const add = () => {
    const own = variantNamesOf(source).length > 1;
    const other = elements.find((el) => el.id !== source.id);
    save({
      ...current,
      rules: [
        ...current.rules,
        {
          action: own || !other ? "next" : "toggle",
          id: newItemId(),
          on: "click",
          source: source.id,
          target: own || !other ? source.id : other.id,
        },
      ],
    });
  };
  const hidden = current.hidden?.includes(source.id) ?? false;
  return (
    <PageSection title="Interactions">
      {mine.map((rule) => (
        <Rule
          key={rule.id}
          layers={elements}
          onChange={(next) => replace(rule.id, next)}
          onRemove={() => replace(rule.id, null)}
          rule={rule}
          source={source.id}
        />
      ))}
      <button
        className="page-builder__button"
        disabled={current.rules.length >= MAX_INTERACTIONS}
        onClick={add}
        type="button"
      >
        <Plus size={14} /> Add interaction
      </button>
      <label className="review-concepts__check" htmlFor={hiddenId}>
        <Checkbox
          checked={hidden}
          id={hiddenId}
          onChange={(event) =>
            save({
              ...current,
              hidden: event.target.checked
                ? [...(current.hidden ?? []), source.id]
                : (current.hidden ?? []).filter((id) => id !== source.id),
            })
          }
        />
        Hidden until an interaction shows it
      </label>
    </PageSection>
  );
}
