import { useId } from "react";
import { layerText } from "../../../config/conceptKinds.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Checkbox } from "../../components/ui/checkbox";
import {
  InstanceVariantField,
  PageComponentVariants,
} from "./PageComponentVariants";
import { PageSection } from "./PageSection";
import { DraftField } from "./PageSiteFields";
import { overridableLayers, useSiteComponentActions } from "./siteComponents";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

const layerName = (layer: ReviewConceptElement) =>
  layerText(layer) || layer.kind;

function ShowLayer({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (show: boolean) => void;
}) {
  const id = useId();
  return (
    <label className="review-concepts__check" htmlFor={id}>
      <Checkbox
        aria-label={`Show ${label}`}
        checked={checked}
        id={id}
        onChange={(event) => onChange(event.target.checked)}
      />
      Show
    </label>
  );
}

/**
 * A selected instance of a site component, or a layer inside one: which
 * component it copies, a way to edit that component or detach, and each
 * component layer's text and visibility for this instance only. `id` names
 * one in a section's slot (and so one the CMS repeats), else the selection.
 */
export function PageInstanceFields({
  editor,
  id,
}: {
  editor: Editor;
  id?: string;
}) {
  const actions = useSiteComponentActions(editor);
  const found = actions?.around(id ?? editor.selected);
  // In a slot's list, only on the instance itself, not each layer in it.
  if (!(actions && found) || (id && found.instance.id !== id)) {
    return null;
  }
  const { component, instance } = found;
  const overrides = instance.instance?.overrides ?? {};
  return (
    <PageSection title={`Component: ${component.info.name}`}>
      <div className="page-builder__row">
        <button
          className="page-builder__button"
          onClick={() => actions.open(component.id)}
          type="button"
        >
          Edit main component
        </button>
        <button
          className="page-builder__button"
          onClick={() => actions.detach(instance.id)}
          type="button"
        >
          Detach
        </button>
      </div>
      <InstanceVariantField
        component={component}
        instance={instance}
        onChange={(variant) => actions.setVariant(instance.id, variant)}
      />
      {overridableLayers(component).map((layer) => {
        const name = layerName(layer);
        const override = overrides[layer.id];
        return (
          <div className="page-builder__override" key={layer.id}>
            <DraftField
              label={name}
              onCommit={(text) =>
                actions.setOverride(
                  instance.id,
                  layer.id,
                  text === layer.text ? { text: undefined } : { text }
                )
              }
              value={override?.text ?? layer.text}
            />
            <ShowLayer
              checked={!override?.hidden}
              label={name}
              onChange={(show) =>
                actions.setOverride(instance.id, layer.id, {
                  hidden: show ? undefined : true,
                })
              }
            />
          </div>
        );
      })}
    </PageSection>
  );
}

/** True when the selected layer is inside an instance, not the instance. */
export const insideInstance = (
  editor: Editor,
  actions: ReturnType<typeof useSiteComponentActions>
) => {
  const found = actions?.around(editor.selected);
  return Boolean(found && found.instance.id !== editor.selected);
};

/** A component frame's name and variants, shown in the page settings. */
export function PageComponentName({
  editor,
  onEdit,
}: {
  editor: Editor;
  onEdit?: (id: string) => void;
}) {
  const { page, resolved, write } = editor;
  if (!page.component) {
    return null;
  }
  const { component } = page;
  return (
    <>
      <PageSection title="Component">
        <DraftField
          label="Component name"
          onCommit={(name) =>
            write({ ...resolved, component: { ...component, name } })
          }
          value={component.name}
        />
        <p className="page-builder__hint">
          Changes here update every instance of this component on the board.
        </p>
      </PageSection>
      <PageComponentVariants editor={editor} onEdit={onEdit} />
    </>
  );
}
