import type { CmsContent } from "./cmsBinding.js";
import {
  type CmsCollection,
  type CmsField,
  type CmsFieldType,
  type CmsItem,
  cleanItem,
  fieldIdOf,
  MAX_FIELDS,
} from "./cmsModel.js";
import { slugify } from "./pageRoute.js";

/**
 * Sanity as a source for the site's CMS. Each Sanity document type becomes a
 * collection and each published document an item, so pages bind Sanity
 * content to kit components exactly as they bind the built-in CMS
 * (cmsBinding.ts). The content is edited in Sanity Studio, not here: these
 * collections are read-only in the builder.
 *
 * Sanity has no fixed field list per type that a query returns, so the fields
 * are read off the documents themselves: a key's type is the first value
 * that says what it is.
 *
 * Shared by the browser and the server, so it uses no browser or Node globals.
 */

export interface SanitySource {
  dataset: string;
  projectId: string;
  /** Where the Studio is, for "Edit in Sanity" links; absent hides them. */
  studioUrl?: string;
}

export interface SanityDoc {
  _id: string;
  _type: string;
  [key: string]: unknown;
}

/** A collection id for a document type; never a UUID, so never a native one. */
export const SANITY_PREFIX = "sanity:";

export const isSanityCollection = (collection: Pick<CmsCollection, "id">) =>
  collection.id.startsWith(SANITY_PREFIX);

const SKIPPED = new Set(["_id", "_type", "_rev", "_createdAt", "_updatedAt"]);
const TITLE_KEYS = ["title", "name", "heading", "label"];
const FIELD_ID = /^[a-z][a-zA-Z0-9]{0,39}$/;
const IMAGE_REF = /^image-([0-9a-f]+)-(\d+x\d+)-([a-z0-9]+)$/i;
const HEX = /^#[0-9a-f]{6}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;
const WEB = /^(https?:\/\/|\/(?!\/))/;
const CAMEL = /([a-z0-9])([A-Z])/g;
const AMP = /&/g;
const LT = /</g;
const GT = />/g;
const BLOCK_STYLE = /^(h[1-6]|blockquote)$/;
const TRAILING_S = /s$/;
const TRAILING_SLASHES = /\/+$/;
const DASHES = /[-_]/g;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** "blogPost" reads "Blog posts". */
export const collectionNameOf = (type: string): string => {
  const words = type.replace(CAMEL, "$1 $2").replace(DASHES, " ").trim();
  const name = words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
  return name.endsWith("s") ? name : `${name}s`;
};

/** An image asset reference as its CDN address. */
export const imageUrlOf = (
  source: SanitySource,
  ref: string
): string | null => {
  const match = IMAGE_REF.exec(ref);
  return match
    ? `https://cdn.sanity.io/images/${source.projectId}/${source.dataset}/${match[1]}-${match[2]}.${match[3]}`
    : null;
};

const escapeHtml = (text: string) =>
  text.replace(AMP, "&amp;").replace(LT, "&lt;").replace(GT, "&gt;");

const isBlocks = (value: unknown): value is Record<string, unknown>[] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.some((block) => isRecord(block) && block._type === "block");

/** Portable text as plain HTML: paragraphs, headings, quotes and list items. */
export const blocksToHtml = (blocks: readonly unknown[]): string =>
  blocks
    .flatMap((block) => {
      if (!(isRecord(block) && block._type === "block")) {
        return [];
      }
      const text = (Array.isArray(block.children) ? block.children : [])
        .map((span) =>
          isRecord(span) && typeof span.text === "string" ? span.text : ""
        )
        .join("");
      const style = typeof block.style === "string" ? block.style : "normal";
      let tag = "p";
      if (block.listItem) {
        tag = "li";
      } else if (BLOCK_STYLE.test(style)) {
        tag = style;
      }
      return [`<${tag}>${escapeHtml(text)}</${tag}>`];
    })
    .join("");

const stringType = (value: string): CmsFieldType => {
  if (HEX.test(value)) {
    return "color";
  }
  if (DATE.test(value)) {
    return "date";
  }
  return WEB.test(value) ? "link" : "text";
};

/** What a value is, as a CMS field; null for what the CMS cannot show. */
const typeOf = (value: unknown): CmsFieldType | null => {
  if (typeof value === "string") {
    return value ? stringType(value) : null;
  }
  if (typeof value === "number") {
    return "number";
  }
  if (typeof value === "boolean") {
    return "toggle";
  }
  if (isBlocks(value)) {
    return "richText";
  }
  if (!isRecord(value)) {
    return null;
  }
  if (value._type === "reference") {
    return "reference";
  }
  const asset = isRecord(value.asset) ? value.asset._ref : null;
  return typeof asset === "string" && IMAGE_REF.test(asset) ? "image" : null;
};

/** A value as the CMS stores it; cmsModel's cleaners check it after. */
const storedValueOf = (
  source: SanitySource,
  type: CmsFieldType,
  value: unknown
): unknown => {
  if (type === "richText") {
    return isBlocks(value) ? blocksToHtml(value) : value;
  }
  if (type === "image" && isRecord(value) && isRecord(value.asset)) {
    const ref = value.asset._ref;
    return typeof ref === "string" ? imageUrlOf(source, ref) : null;
  }
  if (type === "reference" && isRecord(value)) {
    return value._ref;
  }
  return value;
};

const titleOf = (doc: SanityDoc): string => {
  for (const key of TITLE_KEYS) {
    const value = doc[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return doc._id;
};

const slugOf = (doc: SanityDoc): string => {
  const { slug } = doc;
  if (isRecord(slug) && typeof slug.current === "string") {
    return slug.current;
  }
  return typeof slug === "string" ? slug : "";
};

interface KeyedField extends CmsField {
  /** The Sanity key the value is read from. */
  key: string;
}

/** Keys that are never a field: system keys, the title and the slug. */
const isReservedKey = (key: string): boolean =>
  SKIPPED.has(key) || TITLE_KEYS.includes(key) || key === "slug";

/** The field id for a key, numbered past any id already taken. */
const uniqueIdOf = (key: string, seen: Set<string>): string => {
  const wanted = FIELD_ID.test(key) ? key : fieldIdOf(key);
  let id = wanted;
  for (let n = 2; seen.has(id); n += 1) {
    id = `${wanted}${n}`;
  }
  seen.add(id);
  return id;
};

/** The document type a reference value points at, when it is known. */
const referenceTargetOf = (
  type: CmsFieldType,
  value: unknown,
  typeOfId: ReadonlyMap<string, string>
): string | undefined =>
  type === "reference" && isRecord(value) && typeof value._ref === "string"
    ? typeOfId.get(value._ref)
    : undefined;

/** The fields a type's documents carry, in the order they are first seen. */
const fieldsOf = (
  docs: readonly SanityDoc[],
  typeOfId: ReadonlyMap<string, string>
): KeyedField[] => {
  const seen = new Set(["title", "slug"]);
  const byKey = new Map<string, KeyedField>();
  for (const doc of docs) {
    for (const [key, value] of Object.entries(doc)) {
      if (isReservedKey(key) || byKey.has(key) || byKey.size >= MAX_FIELDS) {
        continue;
      }
      const type = typeOf(value);
      if (!type) {
        continue;
      }
      const id = uniqueIdOf(key, seen);
      const target = referenceTargetOf(type, value, typeOfId);
      byKey.set(key, {
        id,
        key,
        name: collectionNameOf(key).replace(TRAILING_S, ""),
        type,
        ...(target ? { collectionId: `${SANITY_PREFIX}${target}` } : {}),
      });
    }
  }
  return [...byKey.values()];
};

/** The documents of every type, as collections and items. */
export const sanityToCms = (
  source: SanitySource,
  docs: readonly SanityDoc[]
): CmsContent & { collections: CmsCollection[]; items: CmsItem[] } => {
  const byType = new Map<string, SanityDoc[]>();
  const typeOfId = new Map<string, string>();
  for (const doc of docs) {
    if (!(isRecord(doc) && typeof doc._id === "string" && doc._type)) {
      continue;
    }
    typeOfId.set(doc._id, doc._type);
    byType.set(doc._type, [...(byType.get(doc._type) ?? []), doc]);
  }
  const collections: CmsCollection[] = [];
  const items: CmsItem[] = [];
  for (const [type, ofType] of byType) {
    const keyed = fieldsOf(ofType, typeOfId);
    const name = collectionNameOf(type);
    const id = `${SANITY_PREFIX}${type}`;
    const collection: CmsCollection = {
      fields: keyed.map(({ key: _key, ...field }) => field),
      id,
      name,
      slug: slugify(name) || "items",
    };
    const collectionUrl = studioUrlFor(source, id);
    collections.push(
      collectionUrl ? { ...collection, editUrl: collectionUrl } : collection
    );
    items.push(...itemsOf(source, collection, keyed, ofType));
  }
  return { collections, items };
};

/** The documents of one type as that collection's items. */
function itemsOf(
  source: SanitySource,
  collection: CmsCollection,
  keyed: ReturnType<typeof fieldsOf>,
  ofType: readonly SanityDoc[]
): CmsItem[] {
  const items: CmsItem[] = [];
  for (const [index, doc] of ofType.entries()) {
    const values: Record<string, unknown> = {};
    for (const field of keyed) {
      values[field.id] = storedValueOf(source, field.type, doc[field.key]);
    }
    const title = titleOf(doc);
    const item = cleanItem(collection, {
      id: doc._id,
      slug: slugOf(doc) || slugify(title),
      sortOrder: index,
      status: "published",
      title,
      values,
    });
    const itemUrl = studioUrlFor(source, collection.id, doc._id);
    if (item) {
      items.push(itemUrl ? { ...item, editUrl: itemUrl } : item);
    }
  }
  return items;
}

/** Where a document is edited in the Studio, when the Studio is known. */
function studioUrlFor(
  source: SanitySource,
  collectionId: string,
  itemId?: string
): string | null {
  if (!source.studioUrl?.startsWith("http")) {
    return null;
  }
  const type = collectionId.slice(SANITY_PREFIX.length);
  const base = source.studioUrl.replace(TRAILING_SLASHES, "");
  return itemId
    ? `${base}/intent/edit/id=${encodeURIComponent(itemId)};type=${encodeURIComponent(type)}`
    : `${base}/structure/${encodeURIComponent(type)}`;
}
