import type { BrandKitDoc } from "../../../config/brandKit.js";
import type { ConceptStyleProp } from "../../../config/conceptStyle.js";
import type { ConceptTextAlign } from "../../../config/conceptTextFields.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import {
  ConceptField,
  ConceptGroup,
  ConceptSelect,
  NumberField,
} from "./ConceptControls";
import { ConceptFontField } from "./ConceptFontField";
import {
  CardTypeFields,
  LineHeightField,
  TEXT_ALIGN_OPTIONS,
  WEIGHTS,
} from "./ConceptTypeFields";

const SIZE_LABELS: Partial<Record<ReviewConceptElement["kind"], string>> = {
  card: "Title size",
  icon: "Icon size",
};

/**
 * An element's Type group: typeface, size, weight, line height and text
 * align, each shown when the element (or its kit style) lets it change.
 */
export function TypeGroup({
  brandDoc,
  canEditAnyProp,
  canEditProp,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  canEditAnyProp: (...props: ConceptStyleProp[]) => boolean;
  canEditProp: (prop: ConceptStyleProp) => boolean;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  const shown =
    element.kind !== "image" &&
    canEditAnyProp(
      "fontFamily",
      "fontId",
      "fontRef",
      "fontSize",
      "fontWeight",
      "lineHeight",
      "textAlign",
      "bodySize",
      "titleWeight"
    );
  if (!shown) {
    return null;
  }
  return (
    <ConceptGroup compact name="Type">
      {canEditAnyProp("fontFamily", "fontId", "fontRef") ? (
        <ConceptFontField
          brandDoc={brandDoc}
          family={element.fontFamily}
          fontId={element.fontId}
          fontRef={element.fontRef}
          fontVar={element.fontVar}
          label="Typeface"
          onChange={onChange}
        />
      ) : null}
      {canEditProp("fontSize") ? (
        <NumberField
          label={SIZE_LABELS[element.kind] ?? "Size"}
          max={72}
          onChange={(fontSize) => onChange({ fontSize })}
          value={element.fontSize}
        />
      ) : null}
      {element.kind === "card" &&
      (canEditProp("bodySize") || canEditProp("titleWeight")) ? (
        <CardTypeFields
          element={element}
          onChange={onChange}
          showBodySize={canEditProp("bodySize")}
          showTitleWeight={canEditProp("titleWeight")}
        />
      ) : null}
      {canEditProp("fontWeight") ? (
        <ConceptField
          label={element.kind === "card" ? "Body weight" : "Weight"}
        >
          <ConceptSelect
            label="Weight"
            onChange={(weight) =>
              onChange({
                fontWeight: Number(
                  weight
                ) as ReviewConceptElement["fontWeight"],
              })
            }
            options={WEIGHTS}
            value={String(element.fontWeight)}
          />
        </ConceptField>
      ) : null}
      {canEditProp("lineHeight") ? (
        <LineHeightField element={element} onChange={onChange} />
      ) : null}
      {canEditProp("textAlign") ? (
        <ConceptField label="Align">
          <ConceptSelect
            label="Text align"
            onChange={(textAlign) =>
              onChange({ textAlign: textAlign as ConceptTextAlign })
            }
            options={TEXT_ALIGN_OPTIONS}
            value={element.textAlign ?? "left"}
          />
        </ConceptField>
      ) : null}
    </ConceptGroup>
  );
}
