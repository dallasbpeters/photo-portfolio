import type { CardSettingKey } from "./cmsCardSettings.js";
import type { CmsValue } from "./cmsModel.js";
import type { ReviewConceptElement } from "./reviewConcept.js";

/**
 * What a card's setting is now, as designed: read back so the CMS panel can
 * show each setting's own control when it isn't read from a field, and the
 * choices a setting's menu offers. The settings themselves, and how a value
 * is written, are in cmsCardSettings.ts.
 */

type Read = (element: ReviewConceptElement) => CmsValue | undefined;

const part =
  (key: "expand" | "fill" | "media" | "ring", name: string): Read =>
  (element) =>
    (element.cardLook?.[key] as Record<string, CmsValue> | undefined)?.[name];

const stop =
  (key: "fill" | "ring", at: 0 | 1): Read =>
  (element) =>
    (element.cardLook?.[key] as { colors?: string[] } | undefined)?.colors?.[
      at
    ];

const READS: Record<CardSettingKey, Read> = {
  arrowColor: part("expand", "icon"),
  borderColor: (el) => el.borderColor,
  borderWidth: (el) => el.borderWidth,
  cardColor: (el) => el.background,
  circleColor: part("expand", "color"),
  circleCorner: part("expand", "corner"),
  circleSize: part("expand", "size"),
  filledWords: part("expand", "ink"),
  gradientAngle: part("fill", "angle"),
  gradientFrom: stop("fill", 0),
  gradientTo: stop("fill", 1),
  iconColor: (el) => el.iconColor,
  iconSize: (el) => el.iconSize,
  mediaDim: part("media", "dim"),
  mediaFit: part("media", "fit"),
  mediaHeight: part("media", "height"),
  mediaPlace: part("media", "placement"),
  paddingX: (el) => el.paddingX,
  paddingY: (el) => el.paddingY,
  radius: (el) => el.radius,
  ring: (el) => Boolean(el.cardLook?.ring),
  ringFrom: stop("ring", 0),
  ringShow: part("ring", "show"),
  ringSpin: part("ring", "spin"),
  ringTo: stop("ring", 1),
  ringWidth: part("ring", "width"),
  textColor: (el) => el.color,
};

/** A card setting's designed value; null when the card has none. */
export const cardSettingValue = (
  element: ReviewConceptElement,
  key: CardSettingKey
): CmsValue => READS[key](element) ?? null;

/** The choices a choice setting offers, as its menu lists them. */
export const CARD_SETTING_CHOICES: Partial<
  Record<CardSettingKey, { label: string; value: string }[]>
> = {
  circleCorner: [
    { label: "Top right", value: "top-right" },
    { label: "Top left", value: "top-left" },
    { label: "Bottom right", value: "bottom-right" },
    { label: "Bottom left", value: "bottom-left" },
  ],
  mediaFit: [
    { label: "Fill", value: "cover" },
    { label: "Whole", value: "contain" },
  ],
  mediaPlace: [
    { label: "Top", value: "top" },
    { label: "Background", value: "background" },
  ],
  ringShow: [
    { label: "Always", value: "always" },
    { label: "On hover", value: "hover" },
  ],
};
