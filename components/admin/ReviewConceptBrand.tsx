import { paletteSwatches } from "../../boards/brand/ActiveBrand";
import { ColorWell } from "../../boards/ColorWell";
import type { BrandKitDoc } from "../../config/brandKit";
import { createConceptElement } from "../../config/conceptDefaults";
import { ELEMENT_STYLE_KEYS } from "../../config/conceptStyleKeys";
import { newItemId } from "../../config/proposal";
import type {
  ReviewConcept,
  ReviewConceptElement,
  ReviewConceptElementKind,
} from "../../config/reviewConcept";

export const conceptFontSelection = (
  family: string,
  fontRef?: string,
  fontId?: string
): string => {
  if (family === "brand" && fontRef) {
    return `brand|${fontRef}`;
  }
  if (family === "app" && fontId) {
    return `app|${fontId}`;
  }
  return family;
};

/** A choice from the font menu; a kit typeface's tie is set by the caller. */
export const conceptFontPatch = (
  value: string
): Pick<ReviewConcept, "fontFamily" | "fontRef" | "fontId" | "fontVar"> => {
  if (value.startsWith("brand|")) {
    return {
      fontFamily: "brand",
      fontId: undefined,
      fontRef: value.slice("brand|".length),
      fontVar: undefined,
    };
  }
  if (value.startsWith("app|")) {
    return {
      fontFamily: "app",
      fontId: value.slice("app|".length),
      fontRef: undefined,
      fontVar: undefined,
    };
  }
  return {
    fontFamily: value as ReviewConcept["fontFamily"],
    fontId: undefined,
    fontRef: undefined,
    fontVar: undefined,
  };
};

/**
 * A color from the brand palette or the swatch. With `allowNone`, "None"
 * clears it (stored as "transparent"): no fill, no border.
 */
export function ConceptColorField({
  allowNone = false,
  ariaLabel,
  brandDoc,
  label,
  onChange,
  value,
}: {
  allowNone?: boolean;
  ariaLabel: string;
  brandDoc?: BrandKitDoc | null;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  const swatches = paletteSwatches(brandDoc?.palette, "");
  return (
    <div className="review-concepts__field review-concepts__field--color">
      <ColorWell
        allowNone={allowNone}
        bindPalette
        label={ariaLabel}
        onChange={onChange}
        swatches={swatches}
        value={value}
      />
      <span>{label}</span>
    </div>
  );
}

/**
 * A new element takes the look of the last one of its kind, so a second
 * button matches the first without restyling it. Content stays the default.
 */
export const addConceptElement = (
  elements: ReviewConceptElement[],
  kind: ReviewConceptElementKind,
  brandDoc?: BrandKitDoc | null
): ReviewConceptElement[] => {
  const fresh = createConceptElement(kind, brandDoc);
  const model = elements.filter((element) => element.kind === kind).at(-1);
  if (!model) {
    return [...elements, fresh];
  }
  const isStyle = (key: string) =>
    (ELEMENT_STYLE_KEYS as readonly string[]).includes(key);
  const content = Object.entries(fresh).filter(([key]) => !isStyle(key));
  const style = Object.entries(model).filter(([key]) => isStyle(key));
  return [
    ...elements,
    Object.fromEntries([...content, ...style]) as ReviewConceptElement,
  ];
};

/** An exact copy, placed right after the original. */
export const duplicateConceptElement = (
  elements: ReviewConceptElement[],
  id: string
): ReviewConceptElement[] =>
  elements.flatMap((element) =>
    element.id === id ? [element, { ...element, id: newItemId() }] : [element]
  );
