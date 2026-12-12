import {
  CARD_SETTING_KEYS,
  CARD_SETTINGS,
  type CardSettingField,
  type CardSettingKey,
  isCardSetting,
} from "./cmsCardSettings.js";
import type { ReviewConceptElementKind } from "./reviewConcept.js";

/**
 * A component's properties that can each read a CMS field (Framer's
 * variables): a card's title, body and media, any other layer's words, a
 * picture's image. Set per layer on the page (PageCms.props), and filled
 * from the item that layer shows: the page's own on a collection page, or,
 * inside a collection list, its copy's item (config/cmsBinding.ts).
 */

const BASE_PROPS = [
  "text",
  "title",
  "body",
  "image",
  "media",
  "background",
  "icon",
  "expand",
  // The words of the layer's tooltip, when it has one.
  "tooltip",
] as const;
/** Every prop, in the order they are filled: a card's settings last, so
 *  they shape the picture its media prop has just put in. */
export const CMS_PROPS = [...BASE_PROPS, ...CARD_SETTING_KEYS] as const;
export type CmsProp = (typeof BASE_PROPS)[number] | CardSettingKey;

/** Each prop's name in the inspector. */
export const CMS_PROP_LABELS: Record<CmsProp, string> = {
  ...(Object.fromEntries(
    CARD_SETTING_KEYS.map((key) => [key, CARD_SETTINGS[key].label])
  ) as Record<CardSettingKey, string>),
  background: "Background picture",
  body: "Body",
  expand: "Corner circle",
  icon: "Icon",
  image: "Picture",
  media: "Media",
  text: "Words",
  title: "Title",
  tooltip: "Tooltip",
};

/** Whether a prop shows a field as words, a picture or an icon. */
export const cmsPropTarget = (
  prop: CmsProp
): "icon" | "image" | "text" | "toggle" | CardSettingField => {
  if (isCardSetting(prop)) {
    return CARD_SETTINGS[prop].reads;
  }
  if (prop === "icon") {
    return "icon";
  }
  if (prop === "expand") {
    return "toggle";
  }
  return prop === "image" || prop === "media" || prop === "background"
    ? "image"
    : "text";
};

/** A button's look a field can set (cmsCardSettings.ts, shared with cards). */
const BUTTON_SETTINGS: CardSettingKey[] = [
  "cardColor",
  "textColor",
  "borderColor",
  "iconColor",
  "borderWidth",
  "radius",
  "paddingX",
  "paddingY",
  "iconSize",
];

/** Kinds that draw an icon a CMS Icon field can set. */
const ICONS = new Set<ReviewConceptElementKind>(["icon", "button"]);

const PICTURES = new Set<ReviewConceptElementKind>(["avatar", "image", "logo"]);
/** Kinds that hold others or draw no words of their own. */
const NO_PROPS = new Set<ReviewConceptElementKind>([
  "canvas",
  "divider",
  "framer",
  "group",
  "navbar",
  "progress",
  "shader",
  "skeleton",
]);

/**
 * The props a layer of this kind offers: its own, and its tooltip's words
 * (shown for a layer that has a tooltip).
 */
export const cmsPropsOf = (kind: ReviewConceptElementKind): CmsProp[] => {
  const own = ownProps(kind);
  // A layer that reads nothing else (a group, artwork) reads no tooltip.
  return kind === "tooltip" || own.length === 0 ? own : [...own, "tooltip"];
};

const ownProps = (kind: ReviewConceptElementKind): CmsProp[] => {
  if (kind === "card") {
    // Its words, a picture across the top or behind them, its icon, and
    // whether its corner circle shows.
    // ...and every other setting of its look (cmsCardSettings.ts).
    return [
      "title",
      "body",
      "media",
      "background",
      "icon",
      "expand",
      ...CARD_SETTING_KEYS,
    ];
  }
  if (PICTURES.has(kind)) {
    return ["image"];
  }
  if (kind === "icon") {
    return ["icon", "iconColor", "iconSize"];
  }
  if (NO_PROPS.has(kind)) {
    return [];
  }
  // A button: its words, its icon, and its colors and size.
  return ICONS.has(kind) ? ["text", "icon", ...BUTTON_SETTINGS] : ["text"];
};

export type CmsPropFields = Partial<Record<CmsProp, string>>;

/** A layer's stored props, keeping only known props naming a field. */
export const cleanCmsProps = (raw: unknown): CmsPropFields | null => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const out: CmsPropFields = {};
  for (const prop of CMS_PROPS) {
    const field = (raw as Record<string, unknown>)[prop];
    if (typeof field === "string" && field) {
      out[prop] = field.slice(0, 40);
    }
  }
  return Object.keys(out).length ? out : null;
};
