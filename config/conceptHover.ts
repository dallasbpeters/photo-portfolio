import { isConceptPaint } from "./conceptColor.js";
import { type ConceptShadow, cleanShadow } from "./conceptShadow.js";

/**
 * How an element changes under the pointer: fill, text, border color and
 * shadow. Each is optional — what is not set stays as it is. Tabs use only
 * the text color, for the tabs that are not the current one.
 */
export interface ConceptHover {
  background?: string;
  borderColor?: string;
  color?: string;
  /** Cards and inputs with an icon: the icon's color. */
  iconColor?: string;
  shadow?: ConceptShadow;
}

/**
 * The kinds a reader would point at: controls, links, cards, pills, tabs,
 * and the words, icons and logos a nav is made of.
 */
const HOVER_KINDS = new Set([
  "text",
  "label",
  "icon",
  "logo",
  "badge",
  "button",
  "tag",
  "card",
  "checkbox",
  "input",
  "link",
  "select",
  "tabs",
  "textarea",
]);

export const takesHover = (kind: string): boolean => HOVER_KINDS.has(kind);

const hex = <K extends string>(key: K, value: unknown) =>
  typeof value === "string" && isConceptPaint(value)
    ? ({ [key]: value } as Record<K, string>)
    : {};

export const cleanHover = (value: unknown): ConceptHover | undefined => {
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const raw = value as Record<string, unknown>;
  const shadow = cleanShadow(raw.shadow);
  const hover: ConceptHover = {
    ...hex("background", raw.background),
    ...hex("borderColor", raw.borderColor),
    ...hex("color", raw.color),
    ...hex("iconColor", raw.iconColor),
    ...(shadow ? { shadow } : {}),
  };
  return Object.keys(hover).length > 0 ? hover : undefined;
};
