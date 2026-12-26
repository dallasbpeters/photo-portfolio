import { CARD_STYLE_KEYS, IMAGE_STYLE_KEYS } from "./conceptKinds.ts";
import { VIDEO_STYLE_KEYS } from "./conceptVideo.ts";
import type { ReviewConceptElement } from "./reviewConcept.ts";

/*
 * The style key lists live apart from reviewConcept.ts so a file that only
 * needs them does not load it. cmsCardSettings.ts did, and reviewConcept
 * leads back round to cmsProps.ts, which reads the card settings as it
 * loads: opened in that order, the page died with "Cannot access
 * 'CARD_SETTING_KEYS' before initialization".
 */

/**
 * An element's look, as opposed to its content: what a brand kit component
 * style sets. `tableBorders` and `tableHeader` stand for a table's borders and
 * header colors, which live inside `table`.
 */
export const PANEL_HEADER_STYLE_KEYS = [
  "headerTypeface",
  "headerFontSize",
  "headerFontWeight",
  "headerLineHeight",
  "headerColor",
  "headerBackground",
] as const;

export const ELEMENT_STYLE_KEYS = [
  ...PANEL_HEADER_STYLE_KEYS,
  "background",
  "color",
  "fontFamily",
  "fontId",
  "fontRef",
  "fontVar",
  "fontSize",
  "fontWeight",
  "lineHeight",
  "textAlign",
  "paddingX",
  "paddingY",
  "fullHeight",
  "contentAlign",
  "radius",
  "borderColor",
  "borderWidth",
  "borderTopWidth",
  "borderLeftWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "shadow",
  ...CARD_STYLE_KEYS,
  "iconColor",
  "iconEndName",
  "iconEndSvg",
  "iconSize",
  "iconName", // A style may set an icon too ("Input / Search"); kept whole.
  "iconSvg",
  "accentColor",
  "checkSize",
  "toastAction",
  "toastClose",
  "barHeight",
  "showValue",
  "dividers",
  "selected",
  "flex",
  "accordionExpanded",
  "summaryIconName",
  "summaryIconSvg",
  "panelCollapsed",
  "panelToggleSide",
  "slideFrom",
  "tabLook",
  "menuLook",
  "hover",
  "focus",
  "tooltip",
  "avatarUrl",
  "avatarInitials",
  "logoUrl", // A Logo style sets which of the kit's logos, and its height.
  "logoHeight",
  ...IMAGE_STYLE_KEYS,
  ...VIDEO_STYLE_KEYS,
  "textStyleId", // Its words' Text component, what it sets over it, and
  "textOwn", // its words' own type (conceptTextStyle.ts, conceptWords.ts).
  "wordStyles",
] as const satisfies readonly (keyof ReviewConceptElement)[];

export const CONCEPT_STYLE_KEYS = [
  ...ELEMENT_STYLE_KEYS,
  "tableBorders",
  "tableHeader",
] as const;

export type ConceptStyleKey = (typeof CONCEPT_STYLE_KEYS)[number];
