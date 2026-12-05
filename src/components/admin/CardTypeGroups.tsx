import type { BrandKitDoc } from "../../../config/brandKit.js";
import type { ConceptStyleProp } from "../../../config/conceptStyle.js";
import { BODY_WORDS } from "../../../config/conceptWords.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import {
  ConceptField,
  ConceptGroup,
  ConceptSelect,
  NumberField,
} from "./ConceptControls";
import { ConceptFontField } from "./ConceptFontField";
import { LineHeightField, WEIGHTS } from "./ConceptTypeFields";
import { ConceptColorField } from "./ReviewConceptBrand";

type Weight = ReviewConceptElement["fontWeight"];

interface Props {
  brandDoc?: BrandKitDoc | null;
  canEditAnyProp: (...props: ConceptStyleProp[]) => boolean;
  canEditProp: (prop: ConceptStyleProp) => boolean;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}

/**
 * A card's title type (CardTypeLook): its own typeface, size, weight,
 * line height and color. Each one not set shows the body's.
 */
function TitleGroup({
  brandDoc,
  canEditAnyProp,
  canEditProp,
  element,
  onChange,
}: Props) {
  if (
    !canEditAnyProp(
      "titleTypeface",
      "fontSize",
      "titleWeight",
      "titleLineHeight",
      "titleColor"
    )
  ) {
    return null;
  }
  const face = element.titleTypeface ?? element;
  // Words given their own type keep it, whatever the title is set in.
  const ownWords = (element.wordStyles ?? []).filter(
    (w) => w.word < BODY_WORDS && (w.face || w.fontWeight || w.fontSize)
  ).length;
  return (
    <ConceptGroup compact name="Title">
      {ownWords ? (
        <p className="brand-kit__hint">
          {ownWords === 1 ? "A title word is" : `${ownWords} title words are`}{" "}
          painted with Font 2 (Content → Words), which wins over these. Paint
          them Font 1 there to follow the title.
        </p>
      ) : null}
      {canEditProp("titleTypeface") ? (
        <ConceptFontField
          brandDoc={brandDoc}
          family={face.fontFamily}
          fontId={face.fontId}
          fontRef={face.fontRef}
          fontVar={face.fontVar}
          label="Title typeface"
          onChange={(titleTypeface) => onChange({ titleTypeface })}
        />
      ) : null}
      {canEditProp("fontSize") ? (
        <NumberField
          label="Title size"
          max={72}
          onChange={(fontSize) => onChange({ fontSize })}
          value={element.fontSize}
        />
      ) : null}
      {canEditProp("titleWeight") ? (
        <ConceptField label="Title weight">
          <ConceptSelect
            label="Title weight"
            onChange={(weight) =>
              onChange({ titleWeight: Number(weight) as Weight })
            }
            options={WEIGHTS}
            value={String(element.titleWeight ?? 700)}
          />
        </ConceptField>
      ) : null}
      {canEditProp("titleLineHeight") ? (
        <NumberField
          label="Title line height"
          max={2.4}
          min={0.8}
          onChange={(titleLineHeight) => onChange({ titleLineHeight })}
          step={0.05}
          value={element.titleLineHeight ?? element.lineHeight}
        />
      ) : null}
      {canEditProp("titleColor") ? (
        <ConceptColorField
          ariaLabel="Title color"
          brandDoc={brandDoc}
          label="Title color"
          onChange={(titleColor) => onChange({ titleColor })}
          value={element.titleColor ?? element.color}
        />
      ) : null}
    </ConceptGroup>
  );
}

/** A card's body type: the card's own typeface, weight and line height. */
function BodyGroup({
  brandDoc,
  canEditAnyProp,
  canEditProp,
  element,
  onChange,
}: Props) {
  if (
    !canEditAnyProp(
      "fontFamily",
      "fontId",
      "fontRef",
      "bodySize",
      "fontWeight",
      "lineHeight",
      "color"
    )
  ) {
    return null;
  }
  return (
    <ConceptGroup compact name="Body">
      {canEditAnyProp("fontFamily", "fontId", "fontRef") ? null : (
        // Locked by the kit variant this copy follows: say so, rather than
        // leave the body's font with no control and no reason.
        <p className="brand-kit__hint">
          The body's typeface is set by this card's kit variant. To change it
          here, tick Typeface under that variant's Overridable props in the
          brand kit, or paint words with Font 2 under Content → Words.
        </p>
      )}
      {canEditAnyProp("fontFamily", "fontId", "fontRef") ? (
        <ConceptFontField
          brandDoc={brandDoc}
          family={element.fontFamily}
          fontId={element.fontId}
          fontRef={element.fontRef}
          fontVar={element.fontVar}
          label="Body typeface"
          onChange={onChange}
        />
      ) : null}
      {canEditProp("bodySize") ? (
        <NumberField
          label="Body size"
          max={72}
          onChange={(bodySize) => onChange({ bodySize })}
          value={element.bodySize ?? element.fontSize}
        />
      ) : null}
      {canEditProp("fontWeight") ? (
        <ConceptField label="Body weight">
          <ConceptSelect
            label="Body weight"
            onChange={(weight) =>
              onChange({ fontWeight: Number(weight) as Weight })
            }
            options={WEIGHTS}
            value={String(element.fontWeight)}
          />
        </ConceptField>
      ) : null}
      {canEditProp("lineHeight") ? (
        <LineHeightField element={element} onChange={onChange} />
      ) : null}
      {canEditProp("color") ? (
        <ConceptColorField
          ariaLabel="Body color"
          brandDoc={brandDoc}
          label="Body color"
          onChange={(color) => onChange({ color })}
          value={element.color}
        />
      ) : null}
    </ConceptGroup>
  );
}

/** A card's type: the title and the body, each in its own group. */
export function CardTypeGroups(props: Props) {
  return (
    <>
      <TitleGroup {...props} />
      <BodyGroup {...props} />
    </>
  );
}
