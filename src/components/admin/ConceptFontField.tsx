import { createContext, useContext, useEffect } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { parseFontRef } from "../../../config/fontRef.js";
import type { FontId } from "../../../config/theme.js";
import { BoardFontPicker } from "../../boards/BoardFontPicker";
import type { BoardFontOption } from "../../boards/hooks/useBoardFontCatalog";
import { loadFont } from "../../theme/fonts";
import { loadFontRef } from "../../theme/remoteFonts";
import { conceptFontPatch } from "./ReviewConceptBrand";

/**
 * The kit an element's fields are edited against (ReviewConceptElementFields
 * provides it): a font picker given no kit of its own lists this one's
 * typefaces, so every picker in the panel offers the same brand fonts.
 */
export const ConceptBrandContext = createContext<BrandKitDoc | null>(null);

/** An element's typeface as the picker's value. */
const pickerValue = (family: string, fontRef?: string, fontId?: string) => {
  if (family === "brand" && fontRef) {
    return fontRef;
  }
  if (family === "app" && fontId) {
    return fontId;
  }
  return `system:${family === "brand" || family === "app" ? "sans" : family}`;
};

/** A picked option as an element's typeface. */
const patchOf = (option: BoardFontOption) => {
  const { typefaceId, value } = option;
  if (!value) {
    return conceptFontPatch("sans");
  }
  // A kit typeface ties the face to it: changing that typeface in the kit
  // changes this too.
  if (typefaceId) {
    return {
      fontFamily: "brand" as const,
      fontId: undefined,
      fontRef: value,
      fontVar: typefaceId,
    };
  }
  if (value.startsWith("system:")) {
    return conceptFontPatch(value.slice("system:".length));
  }
  return conceptFontPatch(
    parseFontRef(value) ? `brand|${value}` : `app|${value}`
  );
};

/**
 * An element's typeface (or a word's, a card title's…): the one font picker
 * (BoardFontPicker), with the kit's typefaces first.
 */
export function ConceptFontField({
  brandDoc: ownDoc,
  family,
  fontId,
  fontRef,
  fontVar,
  label = "Typeface",
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  family: string;
  fontId?: string;
  fontRef?: string;
  /** The kit typeface it is tied to, when it is (typefaceBinding.ts). */
  fontVar?: string;
  label?: string;
  onChange: (patch: ReturnType<typeof conceptFontPatch>) => void;
}) {
  const panelDoc = useContext(ConceptBrandContext);
  const brandDoc = ownDoc ?? panelDoc;
  useEffect(() => {
    if (fontRef) {
      loadFontRef(fontRef);
    }
    if (fontId) {
      void loadFont(fontId as FontId);
    }
  }, [fontId, fontRef]);
  return (
    <div className="review-concepts__field">
      <span>{label}</span>
      <BoardFontPicker
        kit={brandDoc}
        label={label}
        onPick={(option) => {
          const patch = patchOf(option);
          if (patch.fontRef) {
            loadFontRef(patch.fontRef);
          }
          if (patch.fontId) {
            void loadFont(patch.fontId as FontId);
          }
          onChange(patch);
        }}
        system
        typefaceId={family === "brand" ? fontVar : undefined}
        value={pickerValue(family, fontRef, fontId)}
        wide
      />
    </div>
  );
}
