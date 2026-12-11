import type { ReviewConceptElementKind } from "./reviewConcept.js";

/**
 * A component's properties that can each read a CMS field (Framer's
 * variables): a card's title, body and media, any other layer's words, a
 * picture's image. Set per layer on the page (PageCms.props), and filled
 * from the item that layer shows: the page's own on a collection page, or,
 * inside a collection list, its copy's item (config/cmsBinding.ts).
 */

export const CMS_PROPS = [
  "text",
  "title",
  "body",
  "image",
  "media",
  "icon",
] as const;
export type CmsProp = (typeof CMS_PROPS)[number];

/** Each prop's name in the inspector. */
export const CMS_PROP_LABELS: Record<CmsProp, string> = {
  body: "Body",
  icon: "Icon",
  image: "Picture",
  media: "Media",
  text: "Words",
  title: "Title",
};

/** Whether a prop shows a field as words, a picture or an icon. */
export const cmsPropTarget = (prop: CmsProp): "icon" | "image" | "text" => {
  if (prop === "icon") {
    return "icon";
  }
  return prop === "image" || prop === "media" ? "image" : "text";
};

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

/** The props a layer of this kind offers. */
export const cmsPropsOf = (kind: ReviewConceptElementKind): CmsProp[] => {
  if (kind === "card") {
    return ["title", "body", "media"];
  }
  if (PICTURES.has(kind)) {
    return ["image"];
  }
  if (kind === "icon") {
    return ["icon"];
  }
  if (NO_PROPS.has(kind)) {
    return [];
  }
  return ICONS.has(kind) ? ["text", "icon"] : ["text"];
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
