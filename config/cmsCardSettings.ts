import { type CardLook, cleanCardLook, withCardLook } from "./cardLook.ts";
import type { CmsValue } from "./cmsModel.ts";
import {
  CONCEPT_STYLE_KEYS,
  type ConceptStyleKey,
} from "./conceptStyleKeys.ts";
import type { ReviewConceptElement } from "./reviewConcept.ts";

/**
 * Every setting of a card a CMS field can fill, beyond its words, pictures
 * and icon (cmsProps.ts): its colors, edge, corners and padding, its
 * gradient, its ring, how its picture sits, and its corner circle. Each
 * reads one kind of field (a Color field for a color, a Number for a size,
 * a Toggle to turn a part on or off, a Select or Text for a choice), and is
 * cleaned as the card's own setting is, so an item can't break the card.
 */

export type CardSettingField = "color" | "number" | "toggle" | "choice";

interface CardSetting {
  /** The part of the card's panel it sits in. */
  group: string;
  label: string;
  reads: CardSettingField;
  set: (element: ReviewConceptElement, value: CmsValue) => ReviewConceptElement;
}

const COLOR_TEXT =
  /^(#[0-9a-f]{3,8}|[a-z]{3,20}|(rgb|hsl|oklch)a?\([^;{}<>]{1,80}\))$/i;

const asColor = (value: CmsValue): string | null =>
  typeof value === "string" && COLOR_TEXT.test(value.trim())
    ? value.trim()
    : null;

const asNumber = (value: CmsValue): number | null => {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

const SPACES = /[\s_]+/g;

/**
 * An option's words as one of a setting's choices: the choice itself
 * ("Background", "top"), or the first choice its words hold ("Background
 * image", "in the top-right corner"); null when they hold none, so a value
 * that names no choice leaves the card as designed.
 */
const choiceOf =
  (choices: readonly string[]) =>
  (value: CmsValue): string | null => {
    if (typeof value !== "string") {
      return null;
    }
    const said = value.trim().toLowerCase().replace(SPACES, "-");
    return (
      choices.find((c) => c === said) ??
      choices.find((c) => said.includes(c)) ??
      null
    );
  };

/** The element with one of its own style values changed, kept over its kit style. */
const own = <K extends keyof ReviewConceptElement>(
  element: ReviewConceptElement,
  key: K,
  value: ReviewConceptElement[K]
): ReviewConceptElement => ({
  ...element,
  [key]: value,
  overrides: kept(element, key as string),
});

const kept = (element: ReviewConceptElement, key: string): ConceptStyleKey[] =>
  CONCEPT_STYLE_KEYS.includes(key as ConceptStyleKey)
    ? [...new Set([...(element.overrides ?? []), key as ConceptStyleKey])]
    : (element.overrides ?? []);

/** The card's look with one part changed and cleaned; nothing when it fails. */
const look = <K extends keyof CardLook>(
  element: ReviewConceptElement,
  key: K,
  change: (part: Partial<NonNullable<CardLook[K]>>) => unknown
): ReviewConceptElement => {
  const part = (element.cardLook?.[key] ?? {}) as Partial<
    NonNullable<CardLook[K]>
  >;
  const cleaned = cleanCardLook({ [key]: change(part) })?.[key];
  if (!cleaned) {
    return element;
  }
  return {
    ...element,
    cardLook: withCardLook(element.cardLook, key, cleaned as CardLook[K]),
    overrides: kept(element, "cardLook"),
  };
};

const color =
  (key: "background" | "borderColor" | "color" | "iconColor") =>
  (element: ReviewConceptElement, value: CmsValue) => {
    const c = asColor(value);
    return c ? own(element, key, c) : element;
  };

const number =
  (key: "borderWidth" | "iconSize" | "paddingX" | "paddingY" | "radius") =>
  (element: ReviewConceptElement, value: CmsValue) => {
    const n = asNumber(value);
    return n === null ? element : own(element, key, Math.max(0, n));
  };

/** A stop of a two-color part (gradient, ring), the other kept or matched. */
const stop =
  (key: "fill" | "ring", at: 0 | 1) =>
  (element: ReviewConceptElement, value: CmsValue) => {
    const c = asColor(value);
    if (!c) {
      return element;
    }
    return look(element, key, (part) => {
      const colors = [...((part as { colors?: string[] }).colors ?? [])];
      colors[at] = c;
      colors[at === 0 ? 1 : 0] ??= c;
      return { ...part, colors };
    });
  };

const lookValue =
  <K extends "expand" | "fill" | "media" | "ring">(
    key: K,
    name: string,
    read: (value: CmsValue) => unknown
  ) =>
  (element: ReviewConceptElement, value: CmsValue) => {
    const v = read(value);
    return v === null || !element.cardLook?.[key]
      ? element
      : look(element, key, (part) => ({ ...part, [name]: v }));
  };

/** A part on or off: off takes it away; on keeps what was designed. */
const ringOn = (element: ReviewConceptElement, value: CmsValue) => {
  if (typeof value !== "boolean") {
    return element;
  }
  const ring = value
    ? (element.cardLook?.ring ??
      cleanCardLook({ ring: { colors: [element.color, element.background] } })
        ?.ring)
    : undefined;
  return {
    ...element,
    cardLook: withCardLook(element.cardLook, "ring", ring),
    overrides: kept(element, "cardLook"),
  };
};

export const CARD_SETTINGS = {
  arrowColor: {
    group: "Corner circle",
    label: "Arrow color",
    reads: "color",
    set: lookValue("expand", "icon", asColor),
  },
  borderColor: {
    group: "Colors",
    label: "Edge color",
    reads: "color",
    set: color("borderColor"),
  },
  borderWidth: {
    group: "Size",
    label: "Edge width",
    reads: "number",
    set: number("borderWidth"),
  },
  cardColor: {
    group: "Colors",
    label: "Fill color",
    reads: "color",
    set: color("background"),
  },
  circleColor: {
    group: "Corner circle",
    label: "Circle color",
    reads: "color",
    set: lookValue("expand", "color", asColor),
  },
  circleCorner: {
    group: "Corner circle",
    label: "Circle corner",
    reads: "choice",
    set: lookValue(
      "expand",
      "corner",
      choiceOf(["top-right", "top-left", "bottom-right", "bottom-left"])
    ),
  },
  circleSize: {
    group: "Corner circle",
    label: "Circle size",
    reads: "number",
    set: lookValue("expand", "size", asNumber),
  },
  filledWords: {
    group: "Corner circle",
    label: "Words when filled",
    reads: "color",
    set: lookValue("expand", "ink", asColor),
  },
  gradientAngle: {
    group: "Gradient",
    label: "Gradient angle",
    reads: "number",
    set: lookValue("fill", "angle", asNumber),
  },
  gradientFrom: {
    group: "Gradient",
    label: "Gradient from",
    reads: "color",
    set: stop("fill", 0),
  },
  gradientTo: {
    group: "Gradient",
    label: "Gradient to",
    reads: "color",
    set: stop("fill", 1),
  },
  iconColor: {
    group: "Colors",
    label: "Icon color",
    reads: "color",
    set: color("iconColor"),
  },
  iconSize: {
    group: "Size",
    label: "Icon size",
    reads: "number",
    set: number("iconSize"),
  },
  mediaDim: {
    group: "Media",
    label: "Media darken %",
    reads: "number",
    set: lookValue("media", "dim", asNumber),
  },
  mediaFit: {
    group: "Media",
    label: "Media fit",
    reads: "choice",
    set: lookValue("media", "fit", choiceOf(["cover", "contain"])),
  },
  mediaHeight: {
    group: "Media",
    label: "Media height",
    reads: "number",
    set: lookValue("media", "height", asNumber),
  },
  mediaPlace: {
    group: "Media",
    label: "Media place",
    reads: "choice",
    set: lookValue("media", "placement", choiceOf(["top", "background"])),
  },
  paddingX: {
    group: "Size",
    label: "Padding across",
    reads: "number",
    set: number("paddingX"),
  },
  paddingY: {
    group: "Size",
    label: "Padding down",
    reads: "number",
    set: number("paddingY"),
  },
  radius: {
    group: "Size",
    label: "Corner radius",
    reads: "number",
    set: number("radius"),
  },
  ring: { group: "Ring", label: "Ring", reads: "toggle", set: ringOn },
  ringFrom: {
    group: "Ring",
    label: "Ring color 1",
    reads: "color",
    set: stop("ring", 0),
  },
  ringShow: {
    group: "Ring",
    label: "Ring shows",
    reads: "choice",
    set: lookValue("ring", "show", choiceOf(["always", "hover"])),
  },
  ringSpin: {
    group: "Ring",
    label: "Ring turn (s)",
    reads: "number",
    set: lookValue("ring", "spin", asNumber),
  },
  ringTo: {
    group: "Ring",
    label: "Ring color 2",
    reads: "color",
    set: stop("ring", 1),
  },
  ringWidth: {
    group: "Ring",
    label: "Ring width",
    reads: "number",
    set: lookValue("ring", "width", asNumber),
  },
  textColor: {
    group: "Colors",
    label: "Words color",
    reads: "color",
    set: color("color"),
  },
} satisfies Record<string, CardSetting>;

export type CardSettingKey = keyof typeof CARD_SETTINGS;

export const CARD_SETTING_KEYS = Object.keys(CARD_SETTINGS) as CardSettingKey[];

export const isCardSetting = (prop: string): prop is CardSettingKey =>
  Object.hasOwn(CARD_SETTINGS, prop);

/** The CMS field types a setting can read. */
export const CARD_SETTING_FIELD_TYPES: Record<CardSettingField, string[]> = {
  // A choice reads a Select field only: its options are the choices. A
  // Text field (a title, a body) is never a place or a fit.
  choice: ["select"],
  color: ["color"],
  number: ["number"],
  toggle: ["toggle"],
};
