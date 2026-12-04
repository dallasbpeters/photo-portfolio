import { useState } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  editableControls,
  type FramerComponent,
  framerModuleUrl,
  framerName,
} from "../../../config/framerComponent.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { ControlField } from "../../boards/pages/FramerControlField";
import { FramerBrandContext } from "../../boards/pages/FramerImageField";
import { useFramerStatus } from "../review/FramerFrame";
import { Input } from "../ui/input";
import { ConceptField, ConceptGroup, NumberField } from "./ConceptControls";

/** How large a Framer component in a slot is drawn, when not set. */
export const SLOT_FRAMER_SIZE = { height: 240, width: 360 };

/**
 * A Framer component in a slot (a card's, a panel's, a group's, a Stage
 * card's): the link it loads, its size, and a field for each of its
 * property controls once it has loaded in the preview.
 */
export function SlotFramerFields({
  brandDoc,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  const { framer } = element;
  const [link, setLink] = useState(framer?.url ?? "");
  const status = useFramerStatus(element.id);
  const controls = status?.controls;
  const set = (next: Partial<FramerComponent>) =>
    framer && onChange({ framer: { ...framer, ...next } });
  const size = element.canvasSize ?? SLOT_FRAMER_SIZE;
  return (
    <ConceptGroup name="Framer component">
      <ConceptField label="Component link" wide>
        <Input
          aria-label="Component link"
          onChange={(event) => {
            const typed = event.target.value;
            setLink(typed);
            const url = framerModuleUrl(typed);
            if (url && url !== framer?.url) {
              onChange({
                framer: { name: framerName(url), props: {}, url },
                text: framerName(url),
              });
            }
          }}
          placeholder="https://framer.com/m/…"
          size="sm"
          type="url"
          value={link}
        />
      </ConceptField>
      {link && !framerModuleUrl(link) ? (
        <p className="brand-kit__hint">
          Paste the component's link from Framer: it starts with
          https://framer.com/m/.
        </p>
      ) : null}
      <NumberField
        label="Width"
        max={4000}
        onChange={(width) => onChange({ canvasSize: { ...size, width } })}
        value={size.width}
      />
      <NumberField
        label="Height"
        max={4000}
        onChange={(height) => onChange({ canvasSize: { ...size, height } })}
        value={size.height}
      />
      {framer ? (
        <FramerBrandContext.Provider value={brandDoc ?? null}>
          {(controls ? editableControls(controls) : []).map(
            ([name, control]) => (
              <ControlField
                control={control}
                key={name}
                name={name}
                onChange={(value) =>
                  set({ props: { ...framer.props, [name]: value } })
                }
                value={framer.props[name]}
              />
            )
          )}
        </FramerBrandContext.Provider>
      ) : null}
      {framer && !controls && !status?.error ? (
        <p className="brand-kit__hint">
          Its properties show here once it loads in the preview.
        </p>
      ) : null}
      {status?.error ? (
        <p className="brand-kit__hint" role="status">
          {status.error}
        </p>
      ) : null}
    </ConceptGroup>
  );
}
