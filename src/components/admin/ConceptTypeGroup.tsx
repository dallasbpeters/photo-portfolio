import type { BrandKitDoc } from "../../../config/brandKit.js";
import type { ConceptStyleProp } from "../../../config/conceptStyle.js";
import type { ConceptTextAlign } from "../../../config/conceptTextFields.js";
import { withTextOwn } from "../../../config/conceptTextStyle.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { CardTypeGroups } from "./CardTypeGroups";
import {
  ConceptField,
  ConceptGroup,
  ConceptSelect,
  NumberField,
} from "./ConceptControls";
import { ConceptFontField } from "./ConceptFontField";
import {
  LineHeightField,
  TEXT_ALIGN_OPTIONS,
  WEIGHTS,
} from "./ConceptTypeFields";

const SIZE_LABELS: Partial<Record<ReviewConceptElement["kind"], string>> = {
  icon: "Icon size",
};

/**
 * The kit Text component this component's words are set in (brand kit
 * only): its typeface, size, weight, line height and word styles become
 * this component's (conceptTextStyle.ts).
 */
function TextComponentField({
  brandDoc,
  element,
  onChange,
  shown,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
  shown: boolean;
}) {
  const texts = (brandDoc?.componentStyles ?? []).filter(
    (s) => s.kind === "text" && s.id !== element.styleId
  );
  if (!(shown && texts.length && element.kind !== "text")) {
    return null;
  }
  return (
    <ConceptField label="Text component" wide>
      <ConceptSelect
        label="Text component"
        onChange={(id) => onChange({ textStyleId: id || undefined })}
        options={[
          { label: "None: its own type", value: "" },
          ...texts.map((s) => ({ label: s.name, value: s.id })),
        ]}
        value={element.textStyleId ?? ""}
      />
    </ConceptField>
  );
}

function AlignField({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  return (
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
  );
}

/**
 * An element's Type group: typeface, size, weight, line height and text
 * align, each shown when the element (or its kit style) lets it change.
 */
export function TypeGroup({
  brandDoc,
  canEditAnyProp,
  canEditProp,
  element,
  onChange: change,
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
      "titleWeight",
      "titleTypeface",
      "titleLineHeight",
      "titleColor"
    );
  if (!shown) {
    return null;
  }
  // A type setting chosen here wins over the Text component it follows.
  const onChange = (patch: Partial<ReviewConceptElement>) =>
    change(withTextOwn(element, patch));
  const textPick = (
    <TextComponentField
      brandDoc={brandDoc}
      element={element}
      onChange={onChange}
      shown={canEditProp("textStyleId")}
    />
  );
  if (element.kind === "card") {
    return (
      <>
        {textPick}
        <CardTypeGroups
          brandDoc={brandDoc}
          canEditAnyProp={canEditAnyProp}
          canEditProp={canEditProp}
          element={element}
          onChange={onChange}
        />
        {canEditProp("textAlign") ? (
          <ConceptGroup compact name="Align">
            <AlignField element={element} onChange={onChange} />
          </ConceptGroup>
        ) : null}
      </>
    );
  }
  return (
    <ConceptGroup compact name="Type">
      {textPick}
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
      {canEditProp("fontWeight") ? (
        <ConceptField label="Weight">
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
        <AlignField element={element} onChange={onChange} />
      ) : null}
    </ConceptGroup>
  );
}
