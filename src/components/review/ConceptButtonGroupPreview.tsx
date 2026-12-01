import type { CSSProperties, ReactNode } from "react";
import {
  type ConceptSelected,
  selectedCss,
  selectedTokens,
} from "../../../config/conceptSelected.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { ConceptSlotsView } from "./ConceptSlotsView";

const cssDimension = (value: CSSProperties["borderRadius"]): string =>
  typeof value === "number" ? `${value}px` : (value ?? "0px");

/** The selected segment's values, as the group's custom properties. */
const selectedVars = (selected: ConceptSelected | undefined) =>
  selected
    ? Object.fromEntries(
        selectedTokens(selected).map(([k, v]) => [
          `--concept-button-group-${k}`,
          v,
        ])
      )
    : {};

/** A joined row of buttons; a selectable one marks its selected segment. */
export function ButtonGroupPreview({
  draw,
  element,
  style,
}: {
  draw: (element: ReviewConceptElement) => ReactNode;
  element: ReviewConceptElement;
  style: CSSProperties;
}) {
  return (
    <fieldset
      className="concept-button-group"
      data-concept-id={element.id}
      data-selected-look={element.selected?.look}
      style={
        {
          ...style,
          ...selectedVars(element.selected),
          "--concept-button-group-divider": `color-mix(in srgb, ${style.color ?? "currentColor"} 35%, transparent)`,
          "--concept-button-group-radius": cssDimension(style.borderRadius),
          border: style.border ?? 0,
          margin: 0,
          minInlineSize: 0,
        } as CSSProperties
      }
    >
      <legend className="concept-button-group__legend">
        {element.text.trim() || "Actions"}
      </legend>
      {element.selected ? (
        <style>
          {selectedCss(
            `.concept-button-group[data-concept-id="${CSS.escape(element.id)}"] .concept-slot__items > :nth-child(${(element.selectedIndex ?? 0) + 1}) button`,
            (name) => `var(--concept-button-group-${name})`,
            element.selected.look
          )}
        </style>
      ) : null}
      <ConceptSlotsView
        dividers={element.dividers !== false}
        draw={draw}
        slots={element.slots}
      />
    </fieldset>
  );
}
