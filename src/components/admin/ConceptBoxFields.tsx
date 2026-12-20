import { createContext, useContext, useId } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import type { ConceptContentAlign } from "../../../config/conceptContentAlign.js";
import type { ConceptSlotLayout } from "../../../config/conceptSlots.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Checkbox } from "../ui/checkbox";
import { CardLookFields } from "./CardLookFields";
import {
  ConceptField,
  ConceptGroup,
  ConceptSelect,
  NumberField,
} from "./ConceptControls";
/**
 * How the slot a component sits in lays it out (ConceptSlotFields), or null
 * where it sits on its own. Full height has nothing to fill in a column:
 * only a row or a grid gives a component a height beside its own.
 */
export const SlotLayoutContext = createContext<ConceptSlotLayout | null>(null);

/** The element's corner radius and its padding; a card's media and look. */
export function BoxGroup({
  brandDoc,
  element,
  onChange,
  showContentAlign = true,
  showFullHeight = true,
  showPaddingX = true,
  showPaddingY = true,
  showRadius = true,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
  /** A card's Content (where its title, words and slots sit). */
  showContentAlign?: boolean;
  showFullHeight?: boolean;
  showPaddingX?: boolean;
  showPaddingY?: boolean;
  showRadius?: boolean;
}) {
  const id = useId();
  const inColumn = useContext(SlotLayoutContext) === "column";
  const fullHeight = showFullHeight && !inColumn;
  const contentAlign = showContentAlign && element.kind === "card";
  const look =
    element.kind === "card" ? (
      <CardLookFields
        brandDoc={brandDoc}
        element={element}
        onChange={onChange}
      />
    ) : null;
  // What this kind really shows here: a group's padding is its layout's,
  // and only a card or panel can fill its row's height.
  const isGroup = element.kind === "group";
  const padX = showPaddingX && element.kind !== "tabs" && !isGroup;
  const padY = showPaddingY && !isGroup;
  const tall =
    fullHeight && (element.kind === "card" || element.kind === "panel");
  // Nothing to show: no empty Box heading.
  if (!(tall || contentAlign || padX || padY || showRadius)) {
    return look;
  }
  return (
    <>
      <ConceptGroup compact name="Box">
        {showRadius ? (
          <NumberField
            label="Radius"
            max={48}
            onChange={(radius) => onChange({ radius })}
            value={element.radius}
          />
        ) : null}
        {/* A tab's side padding is in the Tabs group, beside the row's. */}
        {showPaddingX &&
          element.kind !== "tabs" &&
          element.kind !== "group" && (
            <NumberField
              label="Padding X"
              onChange={(paddingX) => onChange({ paddingX })}
              value={element.paddingX}
            />
          )}
        {showPaddingY && element.kind !== "group" && (
          <NumberField
            label="Padding Y"
            onChange={(paddingY) => onChange({ paddingY })}
            value={element.paddingY}
          />
        )}
        {fullHeight &&
          (element.kind === "card" || element.kind === "panel") && (
            <label className="review-concepts__check" htmlFor={id}>
              <Checkbox
                checked={element.fullHeight ?? false}
                id={id}
                onChange={(event) =>
                  onChange({ fullHeight: event.target.checked })
                }
              />
              Full height
            </label>
          )}
        {contentAlign ? (
          <ConceptField label="Content">
            <ConceptSelect
              label="Card content"
              onChange={(value) =>
                onChange({
                  contentAlign:
                    value === "start"
                      ? undefined
                      : (value as ConceptContentAlign),
                })
              }
              options={[
                { label: "Top", value: "start" },
                { label: "Middle", value: "center" },
                { label: "Bottom", value: "end" },
                { label: "Spread (footer at the bottom)", value: "between" },
              ]}
              value={element.contentAlign ?? "start"}
            />
          </ConceptField>
        ) : null}
      </ConceptGroup>
      {look}
    </>
  );
}
