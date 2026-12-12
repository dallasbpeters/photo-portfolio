import type { CmsFieldType } from "./cmsModel.js";
import type { CmsProp } from "./cmsProps.js";
import { everyElement } from "./conceptSlots.js";
import { type ReviewConceptElement, splitCardText } from "./reviewConcept.js";

/**
 * A section's cards connected to the CMS in one go, as BYQ's Connect to CMS
 * does: every part of a card (its title, words, pictures, icon, link) is
 * listed with what it shows now, each can become a field, and the cards
 * themselves become the collection's items. Parts are found by their place
 * in the card, so the same part is read from every card alike.
 */

export type PartKind = "text" | "longText" | "image" | "icon" | "link";

export interface CardPart {
  /** The layer in the template card. */
  elementId: string;
  /** Where the layer sits in the card: the same in each card. */
  index: number;
  kind: PartKind;
  /** What the layer reads from the field. */
  prop: CmsProp | "link";
  /** What it shows in the template card. */
  value: string;
}

/** Words long enough to be a paragraph rather than a label. */
const LONG_WORDS = 60;
const PICTURES = new Set(["image", "avatar", "logo"]);
const WORDED = new Set([
  "text",
  "label",
  "button",
  "link",
  "badge",
  "tag",
  "heading",
]);

const pictureOf = (el: ReviewConceptElement) =>
  el.imageUrl ?? el.avatarUrl ?? el.logoUrl ?? "";

const wordsKind = (text: string): PartKind =>
  text.length > LONG_WORDS || text.includes("\n") ? "longText" : "text";

/** A card's own parts: its title, body, picture across the top, icon. */
const cardOwnParts = (el: ReviewConceptElement, index: number): CardPart[] => {
  const { body, title } = splitCardText(el.text);
  const media = el.cardLook?.media?.url;
  const at = { elementId: el.id, index };
  return [
    ...(title
      ? [{ ...at, kind: "text" as const, prop: "title" as const, value: title }]
      : []),
    ...(body
      ? [
          {
            ...at,
            kind: "longText" as const,
            prop: "body" as const,
            value: body,
          },
        ]
      : []),
    ...(media
      ? [
          {
            ...at,
            kind: "image" as const,
            prop: "media" as const,
            value: media,
          },
        ]
      : []),
    ...(el.iconName
      ? [
          {
            ...at,
            kind: "icon" as const,
            prop: "icon" as const,
            value: el.iconName,
          },
        ]
      : []),
  ];
};

/** The parts one layer of a card shows. */
const layerParts = (el: ReviewConceptElement, index: number): CardPart[] => {
  const at = { elementId: el.id, index };
  const parts: CardPart[] = [];
  if (el.kind === "card") {
    parts.push(...cardOwnParts(el, index));
  } else if (PICTURES.has(el.kind)) {
    parts.push({ ...at, kind: "image", prop: "image", value: pictureOf(el) });
  } else if (el.kind === "icon" && el.iconName) {
    parts.push({ ...at, kind: "icon", prop: "icon", value: el.iconName });
  } else if (WORDED.has(el.kind) && el.text) {
    parts.push({
      ...at,
      kind: wordsKind(el.text),
      prop: "text",
      value: el.text,
    });
    if (el.kind === "button" && el.iconName) {
      parts.push({ ...at, kind: "icon", prop: "icon", value: el.iconName });
    }
  }
  if (el.href) {
    parts.push({ ...at, kind: "link", prop: "link", value: el.href });
  }
  return parts;
};

/** Every part of a card that can come from a field, in the card's order. */
export const cardParts = (card: ReviewConceptElement): CardPart[] =>
  everyElement([card]).flatMap((el, index) => layerParts(el, index));

/** What a part shows in another card alike: found by its place in it. */
export const partValue = (
  card: ReviewConceptElement,
  part: CardPart
): string => {
  const el = everyElement([card])[part.index];
  if (!el) {
    return "";
  }
  return (
    layerParts(el, part.index).find((p) => p.prop === part.prop)?.value ?? ""
  );
};

/** The field type a part is kept in. */
export const PART_FIELD_TYPE: Record<PartKind, CmsFieldType> = {
  icon: "icon",
  image: "image",
  link: "link",
  longText: "text",
  text: "text",
};

export const PART_LABEL: Record<PartKind, string> = {
  icon: "Icon",
  image: "Image",
  link: "Link",
  longText: "Long text",
  text: "Text",
};

const BASE_NAMES: Record<PartKind, string> = {
  icon: "Icon",
  image: "Image",
  link: "Link",
  longText: "Details",
  text: "Label",
};

/**
 * A field name for each part: the first words are the item's Title (every
 * item has one), the rest named by kind, numbered when a kind repeats.
 */
export const suggestedNames = (parts: readonly CardPart[]): string[] => {
  const seen = new Map<string, number>();
  let titled = false;
  return parts.map((part) => {
    if (!titled && part.kind === "text") {
      titled = true;
      return "Title";
    }
    const base = BASE_NAMES[part.kind];
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base} ${n}`;
  });
};
