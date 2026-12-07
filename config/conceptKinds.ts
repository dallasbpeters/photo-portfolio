import { type CardLook, cleanCardLook } from "./cardLook.js";
import { CONTENT_ALIGNS } from "./conceptContentAlign.js";
import { cleanIconSvg, conceptIconName } from "./conceptIcon.js";
import { cleanProgressCount } from "./conceptProgress.js";
import { cleanShadow } from "./conceptShadow.js";
import { bounded, isHex, str } from "./conceptValues.js";
import { cleanVideo } from "./conceptVideo.js";
import type {
  ReviewConceptElement,
  ReviewConceptElementKind,
} from "./reviewConcept.js";

/**
 * What only some kinds of element carry — an icon, a box's border and
 * shadow, a checkbox's box, a toast's action, a card's body size — and the
 * rules that keep each.
 */

/** Kinds that may carry an icon beside their text; an icon element always has one. */
const OPTIONAL_ICON_KINDS = new Set<ReviewConceptElementKind>([
  "accordion",
  "alert",
  "badge",
  "button",
  "card",
  "input",
  "tag",
]);

export const takesIcon = (kind: ReviewConceptElementKind): boolean =>
  OPTIONAL_ICON_KINDS.has(kind);

/** Kinds with an icon slot on each side of their text: before and after. */
const END_ICON_KINDS = new Set<ReviewConceptElementKind>([
  "badge",
  "button",
  "tag",
]);

export const takesEndIcon = (kind: ReviewConceptElementKind): boolean =>
  END_ICON_KINDS.has(kind);

/** A card's icon leads at 1.5× its title; an input's sits at text size. */
export const iconSizeOf = (element: ReviewConceptElement): number =>
  element.iconSize ??
  (element.kind === "card"
    ? Math.round(element.fontSize * 1.5)
    : element.fontSize);

export const cleanIcon = (
  kind: ReviewConceptElementKind,
  raw: Partial<ReviewConceptElement>
): Pick<
  ReviewConceptElement,
  | "summaryIconName"
  | "summaryIconSvg"
  | "iconColor"
  | "iconEndName"
  | "iconEndSvg"
  | "iconName"
  | "iconSize"
  | "iconSvg"
> => {
  // An optional icon with an unknown name is dropped, not made a star.
  const named =
    conceptIconName(raw.iconName) ?? (kind === "icon" ? "StarIcon" : null);
  const iconName = named && (kind === "icon" || takesIcon(kind)) ? named : null;
  const iconEndName = takesEndIcon(kind)
    ? conceptIconName(raw.iconEndName)
    : null;
  const summaryIconName =
    kind === "accordion" ? conceptIconName(raw.summaryIconName) : null;
  const iconSvg = iconName ? cleanIconSvg(raw.iconSvg) : undefined;
  const iconEndSvg = iconEndName ? cleanIconSvg(raw.iconEndSvg) : undefined;
  return {
    ...(summaryIconName
      ? { summaryIconName, summaryIconSvg: cleanIconSvg(raw.summaryIconSvg) }
      : {}),
    ...(iconName ? { iconName } : {}),
    ...(iconSvg ? { iconSvg } : {}),
    ...(iconEndName ? { iconEndName } : {}),
    ...(iconEndSvg ? { iconEndSvg } : {}),
    ...(takesIcon(kind) && isHex(raw.iconColor)
      ? { iconColor: raw.iconColor }
      : {}),
    ...(takesIcon(kind) && typeof raw.iconSize === "number"
      ? { iconSize: bounded(raw.iconSize, 8, 96, 24) }
      : {}),
  };
};

/**
 * Kinds drawn as a box, with an editable border (color or none, width) and
 * shadow: the controls, the surfaces and the pills.
 */
const BOX_KINDS = new Set<ReviewConceptElementKind>([
  "accordion",
  "alert",
  "group",
  "tooltip",
  "badge",
  "button",
  "buttonGroup",
  "card",
  "input",
  "navbar",
  "panel",
  "select",
  "table",
  "tag",
  "textarea",
  "upload",
]);

export const takesBox = (kind: ReviewConceptElementKind): boolean =>
  BOX_KINDS.has(kind);

export const cleanBox = (
  kind: ReviewConceptElementKind,
  raw: Partial<ReviewConceptElement>
): Pick<
  ReviewConceptElement,
  | "borderColor"
  | "borderWidth"
  | "borderTopWidth"
  | "borderLeftWidth"
  | "borderRightWidth"
  | "borderBottomWidth"
  | "shadow"
  | "fullHeight"
  | "contentAlign"
> => {
  if (!takesBox(kind)) {
    return {};
  }
  const shadow = cleanShadow(raw.shadow);
  return {
    ...((kind === "card" || kind === "panel") &&
    typeof raw.fullHeight === "boolean"
      ? { fullHeight: raw.fullHeight }
      : {}),
    ...(kind === "card" &&
    (CONTENT_ALIGNS as readonly unknown[]).includes(raw.contentAlign) &&
    raw.contentAlign !== "start"
      ? { contentAlign: raw.contentAlign }
      : {}),
    // "transparent" is the editor's None: kept, so it is not a fallback.
    ...(isHex(raw.borderColor) || raw.borderColor === "transparent"
      ? { borderColor: raw.borderColor }
      : {}),
    ...(typeof raw.borderWidth === "number"
      ? { borderWidth: bounded(raw.borderWidth, 0, 8, 1) }
      : {}),
    ...(typeof raw.borderTopWidth === "number"
      ? { borderTopWidth: bounded(raw.borderTopWidth, 0, 8, 1) }
      : {}),
    ...(typeof raw.borderLeftWidth === "number"
      ? { borderLeftWidth: bounded(raw.borderLeftWidth, 0, 8, 1) }
      : {}),
    ...(typeof raw.borderRightWidth === "number"
      ? { borderRightWidth: bounded(raw.borderRightWidth, 0, 8, 1) }
      : {}),
    ...(typeof raw.borderBottomWidth === "number"
      ? { borderBottomWidth: bounded(raw.borderBottomWidth, 0, 8, 1) }
      : {}),
    ...(shadow ? { shadow } : {}),
  };
};

export const cleanCheckbox = (
  raw: Partial<ReviewConceptElement>
): Pick<ReviewConceptElement, "accentColor" | "checkSize"> => ({
  ...(isHex(raw.accentColor) ? { accentColor: raw.accentColor } : {}),
  ...(typeof raw.checkSize === "number"
    ? { checkSize: bounded(raw.checkSize, 10, 40, 18) }
    : {}),
});

const MAX_TOAST_ACTION = 40;

export const cleanToast = (
  raw: Partial<ReviewConceptElement>
): Pick<
  ReviewConceptElement,
  "accentColor" | "toastAction" | "toastClose"
> => ({
  ...(isHex(raw.accentColor) ? { accentColor: raw.accentColor } : {}),
  ...(typeof raw.toastAction === "string"
    ? { toastAction: str(raw.toastAction, MAX_TOAST_ACTION) }
    : {}),
  ...(typeof raw.toastClose === "boolean"
    ? { toastClose: raw.toastClose }
    : {}),
});

const TITLE_WEIGHTS = [400, 500, 600, 700] as const;

type Face = Pick<
  ReviewConceptElement,
  "fontFamily" | "fontId" | "fontRef" | "fontVar"
>;

/**
 * A card's title and body each have their own type. The body uses the
 * element's own typeface, weight, line height and color, at `bodySize`.
 * The title uses `fontSize`, and these; each one it leaves unset is the
 * body's.
 */
export interface CardTypeLook {
  /** Cards only: the body's type size. The title uses `fontSize`. */
  bodySize?: number;
  /** Cards only: a gradient fill, a gradient ring, a picture (cardLook.ts). */
  cardLook?: CardLook;
  titleColor?: string;
  titleLineHeight?: number;
  titleTypeface?: Face;
  /** Cards only: the title's weight; without it, bolder than the body. */
  titleWeight?: 400 | 500 | 600 | 700;
}

/** The card's own type settings, as a kit style holds them. */
export const CARD_STYLE_KEYS = [
  "bodySize",
  // Gradient fill, ring and media (cardLook.ts): a kit card carries them.
  "cardLook",
  "titleWeight",
  "titleTypeface",
  "titleLineHeight",
  "titleColor",
] as const;

const withLook = (cardLook: CardLook | undefined) =>
  cardLook ? { cardLook } : {};

export const cleanCard = (
  raw: Partial<ReviewConceptElement>,
  /** How a typeface is checked (reviewConcept.ts fontSelection). */
  face: (family: unknown, ref: unknown, id: unknown, v?: unknown) => Face
): CardTypeLook => ({
  ...withLook(cleanCardLook(raw.cardLook)),
  ...(typeof raw.bodySize === "number"
    ? { bodySize: bounded(raw.bodySize, 10, 72, 14) }
    : {}),
  ...(TITLE_WEIGHTS.includes(raw.titleWeight as 400)
    ? { titleWeight: raw.titleWeight }
    : {}),
  ...(raw.titleTypeface && typeof raw.titleTypeface === "object"
    ? {
        titleTypeface: face(
          raw.titleTypeface.fontFamily,
          raw.titleTypeface.fontRef,
          raw.titleTypeface.fontId,
          raw.titleTypeface.fontVar
        ),
      }
    : {}),
  ...(typeof raw.titleLineHeight === "number"
    ? { titleLineHeight: bounded(raw.titleLineHeight, 0.8, 2.4, 1.2) }
    : {}),
  ...(isHex(raw.titleColor) ? { titleColor: raw.titleColor } : {}),
});

/** A progress bar's limits: its value in percent and its bar's height in px. */
export const PROGRESS_LIMITS = {
  barHeight: [2, 24],
  progress: [0, 100],
} as const;

export const cleanProgress = (
  raw: Partial<ReviewConceptElement>
): Pick<
  ReviewConceptElement,
  "accentColor" | "barHeight" | "progress" | "progressCount" | "showValue"
> => {
  const progressCount = cleanProgressCount(raw.progressCount);
  return {
    ...(isHex(raw.accentColor) ? { accentColor: raw.accentColor } : {}),
    barHeight: bounded(raw.barHeight, ...PROGRESS_LIMITS.barHeight, 8),
    progress: bounded(raw.progress, ...PROGRESS_LIMITS.progress, 60),
    ...(progressCount ? { progressCount } : {}),
    ...(typeof raw.showValue === "boolean" ? { showValue: raw.showValue } : {}),
  };
};

const AVATAR_URL = /^https?:\/\//i;
const HTTPS = /^https:\/\//i;
export const cleanAvatar = (raw: Partial<ReviewConceptElement>) => {
  const url = str(raw.avatarUrl, 2048).trim();
  return {
    avatarInitials: str(raw.avatarInitials, 8),
    ...(AVATAR_URL.test(url) && URL.canParse(url) ? { avatarUrl: url } : {}),
  };
};

/** A logo's picture and height; a picture not on https is dropped. */
export const cleanLogo = (
  raw: Partial<ReviewConceptElement>
): Pick<ReviewConceptElement, "logoHeight" | "logoUrl"> => ({
  logoHeight: bounded(raw.logoHeight, 12, 160, 32),
  ...(typeof raw.logoUrl === "string" && HTTPS.test(raw.logoUrl)
    ? { logoUrl: raw.logoUrl.slice(0, 2048) }
    : {}),
});

/** How an image's picture meets its box, as CSS object-fit. */
export const IMAGE_FITS = ["cover", "contain", "fill"] as const;
export type ConceptImageFit = (typeof IMAGE_FITS)[number];

/** An image layer's own fields. */
export interface ConceptImage {
  /** Images: what the picture shows, for screen readers. Blank: decorative. */
  imageAlt?: string;
  /** Images: how the picture meets its box (CSS object-fit). Default cover. */
  imageFit?: ConceptImageFit;
  /** Images: the picture's address. Absent: an empty frame to fill. */
  imageUrl?: string;
}
export const IMAGE_STYLE_KEYS = ["imageUrl", "imageFit", "imageAlt"] as const;

/** An image's picture, fit and alt text; a picture not on http(s) is dropped. */
export const cleanImage = (
  raw: Partial<ReviewConceptElement>
): Pick<ReviewConceptElement, "imageAlt" | "imageFit" | "imageUrl"> => {
  const url = str(raw.imageUrl, 2048).trim();
  const fit = IMAGE_FITS.find((value) => value === raw.imageFit);
  const alt = str(raw.imageAlt, 300).trim();
  return {
    ...(AVATAR_URL.test(url) && URL.canParse(url) ? { imageUrl: url } : {}),
    ...(fit && fit !== "cover" ? { imageFit: fit } : {}),
    ...(alt ? { imageAlt: alt } : {}),
  };
};

/** A picture-bearing layer's fields: an avatar's, a logo's or an image's. */
export const cleanMedia = (
  kind: ReviewConceptElementKind,
  raw: Partial<ReviewConceptElement>
) => {
  if (kind === "avatar") {
    return cleanAvatar(raw);
  }
  if (kind === "logo") {
    return cleanLogo(raw);
  }
  if (kind === "video") {
    return cleanVideo(raw);
  }
  return kind === "image" ? cleanImage(raw) : {};
};

export const cleanStateName = (value: unknown) =>
  typeof value === "string" ? { stateName: value.slice(0, 64) } : {};

/** A layer's own name in the Layers panel, apart from its text. Blank is
 * no name: the panel falls back to the text, then the kind. */
export const LAYER_NAME_MAX = 80;

/** A layer's own words: the name it was given, else its first line of
 * text. Blank when it has neither, so each place picks its own fallback. */
export const layerText = (el: { layerName?: string; text: string }): string =>
  el.layerName || el.text.split("\n")[0].trim();

export const cleanLayerName = (value: unknown) => {
  const name =
    typeof value === "string" ? value.trim().slice(0, LAYER_NAME_MAX) : "";
  return name ? { layerName: name } : {};
};
