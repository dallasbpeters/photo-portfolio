import { CloudUpload } from "lucide-react";
import { useState } from "react";
import { newComponentStyleLook } from "../../../config/componentStyleTransfer.js";
import type { ConceptStyle } from "../../../config/conceptStyle.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { useConfirm } from "../../components/admin/ConfirmProvider";
import { useKitStyleSync } from "../../components/admin/kitStyleSync";
import { newItemId } from "../io/newItemId";

/**
 * A component designed here, saved to the page's brand kit as one of its
 * components, states and all, as Framer saves a component to its library:
 * its look, what it holds, its variants and their triggers. Once saved the
 * layer follows it; saving again sends this design back to the kit, and
 * every page and review using it follows.
 */
export function KitComponentSave({
  component,
  onLinked,
  styles,
}: {
  /** The whole component: a variant's selection saves the component around it. */
  component: ReviewConceptElement;
  /** The layer now follows the kit's component. */
  onLinked: (style: ConceptStyle) => void;
  styles?: ConceptStyle[];
}) {
  const kit = useKitStyleSync();
  const { prompt } = useConfirm();
  const [busy, setBusy] = useState(false);
  if (!kit) {
    return (
      <p className="page-builder__hint">
        Choose a brand kit in the page settings to save components to it.
      </p>
    );
  }
  const linked = styles?.find((style) => style.id === component.styleId);
  const save = async (style: ConceptStyle) => {
    setBusy(true);
    try {
      if (await kit.save(style)) {
        onLinked(style);
      }
    } finally {
      setBusy(false);
    }
  };
  const addNew = async () => {
    const name = await prompt({
      confirmLabel: "Save to kit",
      defaultValue: component.layerName ?? component.text.split("\n")[0] ?? "",
      description: `It becomes one of ${kit.kitName}'s components, its variants and what makes them change included.`,
      placeholder: "Book button",
      title: "Save to the brand kit",
    });
    const trimmed = name?.trim();
    if (trimmed) {
      await save({
        id: newItemId(),
        kind: component.kind,
        look: newComponentStyleLook(component),
        name: trimmed.slice(0, 60),
      });
    }
  };
  return (
    <div className="kit-component-save">
      <button
        className="page-builder__button kit-component-save__main"
        disabled={busy}
        onClick={() =>
          void (linked
            ? save({ ...linked, look: newComponentStyleLook(component) })
            : addNew())
        }
        title={
          linked
            ? `Send this design to ${linked.name} in ${kit.kitName}: every page using it follows`
            : `Save it as a component of ${kit.kitName}`
        }
        type="button"
      >
        <CloudUpload aria-hidden size={14} />
        {linked ? `Update ${linked.name} in the kit` : "Save to brand kit"}
      </button>
      {linked ? (
        <button
          className="page-builder__button"
          disabled={busy}
          onClick={() => void addNew()}
          title="Save it as another component"
          type="button"
        >
          Save as new
        </button>
      ) : null}
    </div>
  );
}
