import { cleanCardLook, withCardLook } from "./cardLook.js";
import type { CmsBinding } from "./cmsBinding.js";
import { CARD_SETTINGS, isCardSetting } from "./cmsCardSettings.js";
import {
  type CmsCollection,
  type CmsItem,
  type CmsValue,
  fieldValue,
} from "./cmsModel.js";
import { CMS_PROPS, type CmsProp, type CmsPropFields } from "./cmsProps.js";
import {
  joinCardText,
  type ReviewConceptElement,
  splitCardText,
} from "./reviewConcept.js";

/**
 * One layer filled from a CMS item (config/cmsBinding.ts binds the page):
 * its single older binding, and each prop it reads (cmsProps.ts), from its
 * words and pictures to every setting of a card's look.
 */

/** A paragraph or heading ends with a blank line; a list item with a break. */
const PARAGRAPH_END = /<\/(p|h\d|blockquote)>/gi;
const ITEM_END = /<\/li>/gi;
const LINE_BREAK = /<br\s*\/?>/gi;
const ANY_TAG = /<[^>]*>/g;
const BLANK_LINES = /\n{3,}/g;
export const WEB_URL = /^https?:\/\//;
/** A path on the site, a #section, or a phone number. */
export const LOCAL_LINK = /^(\/(?!\/)|#|tel:)/;

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
  year: "numeric",
});

/** A value as words on a page. Rich text is shown as its plain text. */
export const valueAsText = (value: CmsValue, type?: string): string => {
  if (value === null) {
    return "";
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (type === "date" && typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : DATE_FORMAT.format(date);
  }
  if (type === "richText" && typeof value === "string") {
    return value
      .replace(PARAGRAPH_END, "\n\n")
      .replace(ITEM_END, "\n")
      .replace(LINE_BREAK, "\n")
      .replace(ANY_TAG, "")
      .replace(BLANK_LINES, "\n\n")
      .trim();
  }
  return String(value);
};

export const fieldType = (
  collection: CmsCollection | undefined,
  field: string
) =>
  collection?.fields.find((f) => f.id === field)?.type ??
  (field === "title" || field === "slug" ? "text" : undefined);

/** One element with its own binding filled from an item. */
export const bindOne = (
  element: ReviewConceptElement,
  binding: CmsBinding,
  item: CmsItem,
  collection: CmsCollection | undefined
): ReviewConceptElement => {
  const value = fieldValue(item, binding.field);
  if (binding.to === "text") {
    return {
      ...element,
      text: valueAsText(value, fieldType(collection, binding.field)),
    };
  }
  // A picture is drawn as an <img src>: only a web address goes in.
  if (
    binding.to === "image" &&
    typeof value === "string" &&
    WEB_URL.test(value)
  ) {
    if (element.kind === "avatar") {
      return { ...element, avatarUrl: value };
    }
    if (element.kind === "image") {
      return { ...element, imageUrl: value };
    }
    return { ...element, logoUrl: value };
  }
  return element;
};

/**
 * An element's words from its item. A button with none (and no icon) is
 * left out, not drawn with its designed words or a "Button" stand-in.
 */
const withWords = (
  element: ReviewConceptElement,
  text: string
): ReviewConceptElement =>
  element.kind === "button" && !text.trim() && !element.iconName
    ? { ...element, cmsEmpty: true, text }
    : { ...element, text };

/**
 * A card's corner circle, on or off by a toggle field: off takes it away;
 * on keeps the designed one, or draws the default where none was designed.
 */
const cornerCircle = (
  element: ReviewConceptElement,
  value: CmsValue
): ReviewConceptElement => {
  if (typeof value !== "boolean") {
    return element;
  }
  const expand = value
    ? (element.cardLook?.expand ??
      cleanCardLook({ expand: { color: "currentColor" } })?.expand)
    : undefined;
  return {
    ...element,
    cardLook: withCardLook(element.cardLook, "expand", expand),
    overrides: [
      ...new Set([...(element.overrides ?? []), "cardLook" as const]),
    ],
  };
};

const BUILT_IN = new Set(["title", "slug"]);
const LINK_PART = /^(.+)\.(text|title)$/;

/** Whether the collection has this field (a link's text or title counts). */
const fieldOf = (
  collection: CmsCollection | undefined,
  field: string
): boolean => {
  if (!collection || BUILT_IN.has(field)) {
    return true;
  }
  const id = LINK_PART.exec(field)?.[1] ?? field;
  return collection.fields.some((f) => f.id === id);
};

/**
 * A field's value on an item. A Toggle never switched on has nothing saved,
 * and the item shows it as Off: it reads as off, not as no value.
 */
const valueIn = (
  item: CmsItem,
  field: string,
  collection: CmsCollection | undefined
): CmsValue => {
  const saved = fieldValue(item, field);
  return saved === null && fieldType(collection, field) === "toggle"
    ? false
    : saved;
};

/**
 * A layer's tooltip saying the item's words; with none, no tooltip, not an
 * empty one. A layer designed without a tooltip stays without.
 */
const withTooltipWords = (
  element: ReviewConceptElement,
  text: string
): ReviewConceptElement => {
  if (!element.tooltip) {
    return element;
  }
  return text.trim()
    ? { ...element, tooltip: { ...element.tooltip, text } }
    : { ...element, tooltip: undefined };
};

/** The props set straight from a value: words, a tooltip, the corner circle. */
const plainProp = (
  element: ReviewConceptElement,
  prop: CmsProp,
  value: CmsValue,
  words: () => string
): ReviewConceptElement | null => {
  if (prop === "text") {
    return withWords(element, words());
  }
  if (prop === "tooltip") {
    return withTooltipWords(element, words());
  }
  return prop === "expand" ? cornerCircle(element, value) : null;
};

/** One prop of a component filled from an item's field. */
const bindProp = (
  element: ReviewConceptElement,
  prop: CmsProp,
  field: string,
  item: CmsItem,
  collection: CmsCollection | undefined
): ReviewConceptElement => {
  const value = valueIn(item, field, collection);
  const words = () => valueAsText(value, fieldType(collection, field));
  // A field the item's collection doesn't have (one picked from another
  // collection) leaves the layer as designed rather than blanking it.
  if (!fieldOf(collection, field)) {
    return element;
  }
  const plain = plainProp(element, prop, value, words);
  if (plain) {
    return plain;
  }
  if (isCardSetting(prop)) {
    return CARD_SETTINGS[prop].set(element, value);
  }
  if (prop === "icon") {
    // An icon by its name, its drawing found where the page is drawn.
    return typeof value === "string" && value
      ? { ...element, iconName: value, iconSvg: undefined }
      : element;
  }
  if (prop === "title" || prop === "body") {
    const card = splitCardText(element.text);
    return {
      ...element,
      text:
        prop === "title"
          ? joinCardText(words(), card.body)
          : joinCardText(card.title, words()),
    };
  }
  if (!(typeof value === "string" && WEB_URL.test(value))) {
    return element;
  }
  if (prop === "media" || prop === "background") {
    const media = cleanCardLook({
      media: {
        ...element.cardLook?.media,
        // Behind its words, darkened so they read, unless the design says.
        ...(prop === "background"
          ? {
              dim: element.cardLook?.media?.dim ?? 35,
              fit: "cover",
              placement: "background",
            }
          : {}),
        url: value,
      },
    })?.media;
    return {
      ...element,
      cardLook: withCardLook(element.cardLook, "media", media),
      // The item's picture is this card's own: a kit style it follows keeps
      // it rather than putting its designed picture back (conceptStyle.ts).
      overrides: [
        ...new Set([...(element.overrides ?? []), "cardLook" as const]),
      ],
    };
  }
  return bindOne(element, { field, to: "image" }, item, collection);
};

/** Every prop a component reads from the CMS, filled from an item. */
export const bindProps = (
  element: ReviewConceptElement,
  props: CmsPropFields | undefined,
  item: CmsItem,
  collection: CmsCollection | undefined
): ReviewConceptElement =>
  // In CMS_PROPS order: a card's media before the settings that shape it.
  CMS_PROPS.reduce((next, prop) => {
    const field = props?.[prop];
    return field ? bindProp(next, prop, field, item, collection) : next;
  }, element);
