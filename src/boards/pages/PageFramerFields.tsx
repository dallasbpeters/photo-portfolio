import { useState } from "react";
import { toast } from "sonner";
import { mapChildren } from "../../../config/conceptSlots.js";
import { stepsOf, withStep } from "../../../config/conceptSteps.js";
import {
  editableControls,
  type FramerComponent,
  framerModuleUrl,
  framerScope,
  isStageMenu,
} from "../../../config/framerComponent.js";
import type {
  ReviewConcept,
  ReviewConceptElement,
} from "../../../config/reviewConcept.js";
import {
  menuWithoutCards,
  sectionsFromStageMenu,
  withStageSections,
} from "../../../config/stageSections.js";
import { useFramerStatus } from "../../components/review/FramerFrame";
import { Input } from "../../components/ui/input";
import { useActiveBrand } from "../brand/ActiveBrand";
import { ControlField } from "./FramerControlField";
import { FramerBrandContext } from "./FramerImageField";
import { PageField, PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

/** The concept with one Framer layer's component replaced, in every state. */
const withFramer = (
  concept: ReviewConcept,
  id: string,
  framer: FramerComponent
): ReviewConcept => {
  const change = (e: ReviewConceptElement): ReviewConceptElement =>
    mapChildren(e.id === id ? { ...e, framer } : e, change);
  return stepsOf(concept).reduce(
    (next, step, index) =>
      withStep(next, index, { ...step, elements: step.elements.map(change) }),
    concept
  );
};

function TextField({
  label,
  onChange,
  type = "text",
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  type?: "text" | "url";
  value: string;
}) {
  return (
    <PageField label={label}>
      <Input
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
        size="sm"
        tone="board"
        type={type}
        value={value}
      />
    </PageField>
  );
}

/**
 * A Framer layer's settings: the link it loads, and a field for each of the
 * component's property controls once it has loaded on the canvas.
 */
export function PageFramerFields({ editor }: { editor: Editor }) {
  const { element, patchElement } = editor;
  const brand = useActiveBrand();
  const imageKit = editor.page.kitId ? editor.doc : brand?.kit?.resolvedDoc;
  const framer = element?.kind === "framer" ? element.framer : undefined;
  const [link, setLink] = useState(framer?.url ?? "");
  const status = useFramerStatus(element?.id);
  const controls = status?.controls;
  if (!framer) {
    return null;
  }
  const set = (next: Partial<FramerComponent>) =>
    patchElement({ framer: { ...framer, ...next } });
  const fields = controls ? editableControls(controls) : [];
  const typed = framerModuleUrl(link);
  return (
    <PageSection title="Framer component">
      <TextField
        label="Component link"
        onChange={(value) => {
          setLink(value);
          const url = framerModuleUrl(value);
          if (url && url !== framer.url) {
            set({ props: {}, scope: undefined, url });
          }
        }}
        type="url"
        value={link}
      />
      {link && !typed ? (
        <p className="page-builder__hint">
          Paste the component's link from Framer: it starts with
          https://framer.com/m/.
        </p>
      ) : null}
      {isStageMenu(framer.url) ? (
        <button
          className="page-builder__button"
          onClick={() => {
            const made = sectionsFromStageMenu(framer.props);
            if (!element || made.length === 0) {
              toast("The menu has no cards to move");
              return;
            }
            const menu = {
              ...framer,
              props: menuWithoutCards(framer.props, made),
            };
            editor.write({
              ...editor.resolved,
              concept: withFramer(editor.resolved.concept, element.id, menu),
              sections: withStageSections(editor.resolved.sections ?? [], made),
            });
            toast.success(
              `${made.length} section${made.length === 1 ? "" : "s"} now on the page`
            );
          }}
          type="button"
        >
          Move the menu's cards onto the page
        </button>
      ) : null}
      {isStageMenu(framer.url) ? (
        <PageField label="Playback context">
          <span title="Stage Menu moves the page when it opens.">
            Whole page
          </span>
        </PageField>
      ) : (
        <PageSelect
          label="Playback context"
          onChange={(scope) =>
            set({ scope: scope === "page" ? "page" : "layer" })
          }
          options={[
            { label: "Component layer", value: "layer" },
            { label: "Whole page", value: "page" },
          ]}
          value={framerScope(framer)}
        />
      )}
      <FramerBrandContext.Provider value={imageKit ?? null}>
        {fields.map(([name, control]) => (
          <ControlField
            control={control}
            key={name}
            name={name}
            onChange={(value) =>
              set({ props: { ...framer.props, [name]: value } })
            }
            value={framer.props[name]}
          />
        ))}
      </FramerBrandContext.Provider>
      {controls && fields.length === 0 ? (
        <p className="page-builder__hint">
          This component has no properties to set.
        </p>
      ) : null}
      {status?.error ? (
        <div role="status">
          <p className="page-builder__hint">{status.error}</p>
          <button
            className="page-builder__button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("retry-framer-component", {
                  detail: element?.id,
                })
              )
            }
            type="button"
          >
            Retry loading
          </button>
        </div>
      ) : null}
      {controls || status?.error ? null : (
        <p className="page-builder__hint">
          Its properties show here once it loads on the canvas.
        </p>
      )}
    </PageSection>
  );
}

/** What an insert value holds for a Framer component: its link. */
export const FRAMER_INSERT = "framer:";

/** The Insert tab's Framer section: paste a component's link to add it. */
export function PageFramerInsert({
  disabled,
  onInsert,
}: {
  disabled: boolean;
  onInsert: (value: string) => void;
}) {
  const [link, setLink] = useState("");
  const url = framerModuleUrl(link);
  return (
    <PageSection open={false} title="Framer components">
      <TextField
        label="Component link"
        onChange={setLink}
        type="url"
        value={link}
      />
      <p className="page-builder__hint">
        In Framer, right-click a component and copy its link (framer.com/m/…).
        Its properties appear in the inspector.
      </p>
      <button
        className="page-builder__button"
        disabled={disabled || !url}
        onClick={() => {
          if (url) {
            onInsert(`${FRAMER_INSERT}${url}`);
            setLink("");
          }
        }}
        type="button"
      >
        Add Framer component
      </button>
    </PageSection>
  );
}
