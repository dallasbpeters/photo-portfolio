import { cleanHref } from "./conceptLink.js";
import { slugify } from "./pageRoute.js";
import { cleanStudio } from "./pageSectionStyle.js";

/**
 * A site's content, Framer CMS style: collections of items, each item a set
 * of typed field values. Pages read it through bindings (cmsBinding.ts), so
 * the words and pictures change without touching the design.
 *
 * Shared by the browser and the server, so it uses no browser or Node globals.
 * Every value that comes in is cleaned here before it is stored or drawn.
 */

export const CMS_FIELD_TYPES = [
  "text",
  "richText",
  "image",
  "link",
  "date",
  "number",
  "toggle",
  "color",
  "reference",
  /** Several items of another collection, as their ids (referencedIds). */
  "references",
  "select",
  "icon",
] as const;
export type CmsFieldType = (typeof CMS_FIELD_TYPES)[number];

export interface CmsField {
  /** For a reference or multi-reference: the collection it points into. */
  collectionId?: string;
  /** Stable key the values are stored under; survives a rename. */
  id: string;
  name: string;
  /** For a select: the choices an item picks one of, in order. */
  options?: string[];
  type: CmsFieldType;
}

export interface CmsCollection {
  /**
   * Set when the content lives elsewhere (Sanity, config/sanityCms.ts): the
   * collection is read-only here and edited at this address.
   */
  editUrl?: string;
  fields: CmsField[];
  id: string;
  name: string;
  /** The path its collection page is served under, e.g. "blog". */
  slug: string;
}

export type CmsValue = string | number | boolean | null;

export type CmsItemStatus = "draft" | "published";

export interface CmsItem {
  collectionId: string;
  /** Where an item from outside (Sanity) is edited. */
  editUrl?: string;
  id: string;
  /** The last part of the item's page path, e.g. "my-first-post". */
  slug: string;
  /** Lower comes first when nothing else orders a list. */
  sortOrder: number;
  status: CmsItemStatus;
  /** The item's title, always present, also its default slug. */
  title: string;
  values: Record<string, CmsValue>;
}

export const MAX_FIELDS = 40;
const MAX_NAME = 80;
const MAX_TEXT = 4000;
const MAX_RICH_TEXT = 100_000;
const MAX_URL = 2000;
const MAX_OPTIONS = 50;
const FIELD_ID = /^[a-z][a-zA-Z0-9]{0,39}$/;
const DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;
const NOT_WORD = /[^a-zA-Z0-9 ]/g;
const SPACES = /\s+/;
const LEADING_DIGITS = /^\d+/;
const HEX = /^#[0-9a-f]{6}$/i;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown, max: number): string =>
  typeof value === "string" ? value.slice(0, max) : "";

const ITEM_ID = /^[\w-]{1,64}$/;
const MAX_REFERENCES = 100;

/**
 * The items a multi-reference field names, in its order: stored as their
 * ids joined by commas, as a field's value is one plain value.
 */
export const referencedIds = (value: unknown): string[] => {
  const ids = (typeof value === "string" ? value.split(",") : [])
    .map((id) => id.trim())
    .filter((id) => ITEM_ID.test(id));
  return [...new Set(ids)].slice(0, MAX_REFERENCES);
};

/** A field key from its name: "Cover image" becomes "coverImage". */
export const fieldIdOf = (name: string): string => {
  const words = name
    .normalize("NFKD")
    .replace(NOT_WORD, " ")
    .trim()
    .split(SPACES)
    .filter(Boolean);
  const id = words
    .map((word, i) =>
      i === 0
        ? word.toLowerCase()
        : word[0]?.toUpperCase() + word.slice(1).toLowerCase()
    )
    .join("")
    .replace(LEADING_DIGITS, "")
    .slice(0, 40);
  return id || "field";
};

/** Only web addresses and site-relative paths reach a page. */
/** An icon field's value: an icon's name from the pack, as layers keep it. */
const ICON_NAME = /^[A-Za-z][A-Za-z0-9]{0,79}$/;
const cleanIconName = (value: unknown): string | null =>
  typeof value === "string" && ICON_NAME.test(value) ? value : null;

/** A link field's value, or null when it isn't a link (conceptLink.ts). */
const cleanLink = (value: unknown): string | null => cleanHref(value) || null;

const safeUrl = (value: unknown): string | null => {
  if (typeof value !== "string" || !value || value.length > MAX_URL) {
    return null;
  }
  if (value.startsWith("/") && !value.startsWith("//")) {
    return value;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null;
  } catch {
    return null;
  }
};

/** A select's choices: trimmed, unique, none empty. */
export const cleanOptions = (value: unknown): string[] => {
  const out: string[] = [];
  for (const raw of Array.isArray(value) ? value : []) {
    const option = text(raw, MAX_NAME).trim();
    if (option && !out.includes(option) && out.length < MAX_OPTIONS) {
      out.push(option);
    }
  }
  return out;
};

export const cleanField = (value: unknown): CmsField | null => {
  if (!isRecord(value)) {
    return null;
  }
  const name = text(value.name, MAX_NAME).trim();
  const type = CMS_FIELD_TYPES.includes(value.type as CmsFieldType)
    ? (value.type as CmsFieldType)
    : null;
  if (!(name && type)) {
    return null;
  }
  const id =
    typeof value.id === "string" && FIELD_ID.test(value.id)
      ? value.id
      : fieldIdOf(name);
  const collectionId =
    (type === "reference" || type === "references") &&
    typeof value.collectionId === "string"
      ? value.collectionId.slice(0, 64)
      : undefined;
  const options = type === "select" ? cleanOptions(value.options) : undefined;
  return {
    id,
    name,
    type,
    ...(collectionId ? { collectionId } : {}),
    ...(options ? { options } : {}),
  };
};

/** Fields with unique keys, in order; "title" and "slug" are built in. */
export const cleanFields = (value: unknown): CmsField[] => {
  const seen = new Set(["title", "slug"]);
  const out: CmsField[] = [];
  for (const raw of Array.isArray(value) ? value : []) {
    const field = cleanField(raw);
    if (!field || out.length >= MAX_FIELDS) {
      continue;
    }
    const { id: wanted } = field;
    let id = wanted;
    for (let n = 2; seen.has(id); n += 1) {
      id = `${wanted}${n}`;
    }
    seen.add(id);
    out.push({ ...field, id });
  }
  return out;
};

export const cleanCollection = (value: unknown): CmsCollection | null => {
  if (!isRecord(value) || typeof value.id !== "string") {
    return null;
  }
  const name = text(value.name, MAX_NAME).trim();
  if (!name) {
    return null;
  }
  return {
    fields: cleanFields(value.fields),
    id: value.id.slice(0, 64),
    name,
    slug: slugify(text(value.slug, 200)) || slugify(name) || "items",
  };
};

/** One item's id, or several joined (a multi-reference): null for none. */
const referenceValue = (type: CmsFieldType, value: unknown): CmsValue => {
  if (type === "references") {
    return referencedIds(value).join(",") || null;
  }
  return typeof value === "string" ? value.slice(0, 64) || null : null;
};

/** One field's value as its type allows, or null when it doesn't fit. */
export const cleanValue = (field: CmsField, value: unknown): CmsValue => {
  switch (field.type) {
    case "text":
      return text(value, MAX_TEXT) || null;
    case "richText":
      return text(value, MAX_RICH_TEXT) || null;
    case "image":
      return safeUrl(value);
    case "icon":
      return cleanIconName(value);
    case "link":
      // Anywhere a link may go (conceptLink.ts): an address or path, a
      // #section, mail or phone, or a site page or CMS item, kept by name.
      return cleanLink(value);
    case "date":
      return typeof value === "string" && DATE.test(value) ? value : null;
    case "number":
      return typeof value === "number" && Number.isFinite(value) ? value : null;
    case "toggle":
      return typeof value === "boolean" ? value : null;
    case "color":
      return typeof value === "string" && HEX.test(value)
        ? value.toLowerCase()
        : null;
    case "reference":
    case "references":
      return referenceValue(field.type, value);
    case "select":
      // One of its options, or none: a removed option leaves items blank.
      return typeof value === "string" && field.options?.includes(value)
        ? value
        : null;
    default:
      return null;
  }
};

/**
 * What a field keeps beside its value: a link's words and title, and how an
 * image made in the Studio was made.
 */
const besideValue = (
  field: CmsField,
  raw: Record<string, unknown>,
  value: CmsValue
): Record<string, string> => {
  const kept: Record<string, string> = {};
  if (field.type === "link") {
    for (const key of [linkTextKey(field.id), linkTitleKey(field.id)]) {
      const words = text(raw[key], MAX_NAME * 2).trim();
      if (words) {
        kept[key] = words;
      }
    }
  }
  const studio =
    field.type === "image" && value !== null
      ? studioJson(raw[imageStudioKey(field.id)])
      : null;
  if (studio) {
    kept[imageStudioKey(field.id)] = studio;
  }
  return kept;
};

export const cleanItem = (
  collection: CmsCollection,
  value: unknown
): CmsItem | null => {
  if (!isRecord(value) || typeof value.id !== "string") {
    return null;
  }
  const title = text(value.title, MAX_NAME * 2).trim();
  if (!title) {
    return null;
  }
  const raw = isRecord(value.values) ? value.values : {};
  const values: Record<string, CmsValue> = {};
  for (const field of collection.fields) {
    const clean = cleanValue(field, raw[field.id]);
    if (clean !== null) {
      values[field.id] = clean;
    }
    Object.assign(values, besideValue(field, raw, clean));
  }
  return {
    collectionId: collection.id,
    id: value.id.slice(0, 64),
    slug: slugify(text(value.slug, 200)) || slugify(title) || "item",
    sortOrder:
      typeof value.sortOrder === "number" && Number.isFinite(value.sortOrder)
        ? Math.round(value.sortOrder)
        : 0,
    status: value.status === "published" ? "published" : "draft",
    title,
    values,
  };
};

/**
 * A link field holds an address, and beside it the words it shows (a
 * button's "Sign up") and its title (the hover note): kept in the item's
 * values under the field's id with ".text" and ".title".
 */
export const linkTextKey = (fieldId: string): string => `${fieldId}.text`;
export const linkTitleKey = (fieldId: string): string => `${fieldId}.title`;

/**
 * An image made in the Studio keeps how it was made (its tool and every
 * setting, as JSON) beside its address, under the field's id with
 * ".studio", so "Edit in Studio" opens it again as it was left.
 */
export const imageStudioKey = (fieldId: string): string => `${fieldId}.studio`;

const MAX_STUDIO_JSON = 60_000;

/** A Studio recipe as stored JSON, or null when it isn't one. */
const studioJson = (value: unknown): string | null => {
  if (typeof value !== "string" || value.length > MAX_STUDIO_JSON) {
    return null;
  }
  try {
    const studio = cleanStudio(JSON.parse(value));
    return studio ? JSON.stringify(studio) : null;
  } catch {
    return null;
  }
};

/** A field's value on an item, with the built-in title and slug. */
export const fieldValue = (item: CmsItem, fieldId: string): CmsValue => {
  if (fieldId === "title") {
    return item.title;
  }
  if (fieldId === "slug") {
    return item.slug;
  }
  return item.values[fieldId] ?? null;
};
