import { Plus } from "lucide-react";
import { initialState } from "../../../config/componentStates.js";
import {
  addComponentVariant,
  canHaveVariants,
  componentVariantNames,
  type NewVariant,
} from "../../../config/componentVariants.js";
import {
  type SiteComponent,
  variantRoot,
} from "../../../config/pageComponents.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";
import "./PageComponentEditor.css";

type Editor = ReturnType<typeof usePageCanvas>;

const ADD: { kind: NewVariant; label: string }[] = [
  { kind: "hover", label: "Hover state" },
  { kind: "press", label: "Pressed state" },
  { kind: "variant", label: "Variant" },
];

/**
 * A component frame's variants and states, as Framer has them: add Hover or
 * Pressed (each comes with its trigger) or a plain variant, and open the
 * component view to edit them side by side.
 */
export function PageComponentVariants({
  editor,
  onEdit,
}: {
  editor: Editor;
  onEdit?: (id: string) => void;
}) {
  const { page, resolved, write } = editor;
  const root = variantRoot(page);
  const names = componentVariantNames(page);
  const add = (kind: NewVariant) => {
    const next = addComponentVariant(resolved, kind);
    if (next) {
      write(next.page);
      editor.setSelected(next.variantId);
    }
  };
  const open = canHaveVariants(page);
  return (
    <PageSection title="Variants">
      {names.length ? (
        <div className="page-builder__variants">
          {names.map((name, index) => (
            <button
              className="page-builder__variant"
              key={root?.group.elements[index]?.id ?? name}
              onClick={() =>
                editor.setSelected(root?.group.elements[index]?.id ?? null)
              }
              type="button"
            >
              <span>{name}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="page-builder__hint">
          Give this component states like Hover and Pressed, or variants an
          instance can switch to. Each starts as a copy of Default.
        </p>
      )}
      <div className="page-builder__row">
        {ADD.map(({ kind, label }) => (
          <button
            className="page-builder__button"
            disabled={!open}
            key={kind}
            onClick={() => add(kind)}
            type="button"
          >
            <Plus size={14} /> {label}
          </button>
        ))}
      </div>
      {root && onEdit ? (
        <button
          className="page-builder__button"
          onClick={() => onEdit(root.id)}
          type="button"
        >
          Edit variants side by side
        </button>
      ) : null}
      {open ? null : (
        <p className="page-builder__hint">
          {names.length
            ? "This component has as many variants as it can hold."
            : "These layers nest too deeply to take variants. Flatten a group to make room."}
        </p>
      )}
    </PageSection>
  );
}

/** On an instance: which of its component's variants it starts in. */
export function InstanceVariantField({
  component,
  instance,
  onChange,
}: {
  component: SiteComponent;
  instance: ReviewConceptElement;
  onChange: (variant: number | undefined) => void;
}) {
  const names = componentVariantNames(component.page);
  if (names.length < 2) {
    return null;
  }
  const root = variantRoot(component.page);
  const initial = root ? initialState(root.group) : 0;
  const chosen = instance.instance?.variant;
  const inherited = chosen === undefined || chosen >= names.length;
  return (
    <PageSelect
      label="Variant"
      onChange={(value) =>
        onChange(value === "inherit" ? undefined : Number(value))
      }
      options={[
        { label: `Component default (${names[initial]})`, value: "inherit" },
        ...names.map((name, index) => ({ label: name, value: String(index) })),
      ]}
      value={inherited ? "inherit" : String(chosen)}
    />
  );
}
