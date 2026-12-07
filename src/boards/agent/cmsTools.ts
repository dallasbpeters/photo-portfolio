import type {
  CmsCollection,
  CmsField,
  CmsFieldType,
  CmsItem,
  CmsItemStatus,
  CmsValue,
} from "../../../config/cmsModel.js";
import {
  CMS_FIELD_TYPES,
  cleanOptions,
  fieldIdOf,
} from "../../../config/cmsModel.js";
import { slugify } from "../../../config/pageRoute.js";
import { isSanityCollection } from "../../../config/sanityCms.js";
import { siteCmsApi } from "../../services/siteCmsService";
import type { MemoryToolContext } from "./memoryTools";

/**
 * The agent's CMS tools (config/canvasAgentCms.ts): the board's site
 * collections and items, read and written through the same API the CMS
 * editor uses. A Sanity collection is read-only here, as in the editor.
 */

type Input = Record<string, unknown>;

/** Long values cut short in what read_cms hands back. */
const SHOWN = 160;
const BLANK_LINES = /\n\s*\n/;
const ESCAPE = /[&<>]/g;
const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};

const short = (value: CmsValue): CmsValue =>
  typeof value === "string" && value.length > SHOWN
    ? `${value.slice(0, SHOWN)}…`
    : value;

const readCms = async (ctx: MemoryToolContext) => {
  const { collections, items } = await siteCmsApi.load(ctx.boardId);
  return {
    collections: collections.map((c) => ({
      fields: c.fields.map((f) => ({
        id: f.id,
        name: f.name,
        type: f.type,
        ...(f.collectionId ? { references: f.collectionId } : {}),
        ...(f.options ? { options: f.options } : {}),
      })),
      id: c.id,
      items: items
        .filter((i) => i.collectionId === c.id)
        .map((i) => ({
          id: i.id,
          slug: i.slug,
          status: i.status,
          title: i.title,
          values: Object.fromEntries(
            Object.entries(i.values).map(([k, v]) => [k, short(v)])
          ),
        })),
      name: c.name,
      readOnly: isSanityCollection(c) || undefined,
      slug: c.slug,
    })),
  };
};

const fieldsToAdd = (raw: unknown, existing: CmsField[]): CmsField[] => {
  if (!Array.isArray(raw)) {
    return [];
  }
  const taken = new Set(existing.map((f) => f.name.toLowerCase()));
  return raw.flatMap((entry): CmsField[] => {
    const f = (entry ?? {}) as Input;
    const name = typeof f.name === "string" ? f.name.trim() : "";
    const type = CMS_FIELD_TYPES.find((t) => t === f.type) as
      | CmsFieldType
      | undefined;
    if (!(name && type) || taken.has(name.toLowerCase())) {
      return [];
    }
    taken.add(name.toLowerCase());
    return [
      {
        id: fieldIdOf(name),
        name,
        type,
        ...(type === "reference" && typeof f.references === "string"
          ? { collectionId: f.references }
          : {}),
        ...(type === "select" ? { options: cleanOptions(f.options) } : {}),
      },
    ];
  });
};

const saveCollection = async (ctx: MemoryToolContext, input: Input) => {
  const { collections } = await siteCmsApi.load(ctx.boardId);
  const current =
    typeof input.collectionId === "string"
      ? collections.find((c) => c.id === input.collectionId)
      : undefined;
  if (input.collectionId && !current) {
    throw new Error(`There is no collection ${String(input.collectionId)}`);
  }
  if (current && isSanityCollection(current)) {
    throw new Error(`${current.name} lives in Sanity; change it there`);
  }
  const name =
    typeof input.name === "string" && input.name.trim()
      ? input.name.trim()
      : current?.name;
  if (!name) {
    throw new Error("name is required for a new collection");
  }
  const existing = current?.fields ?? [];
  const saved = await siteCmsApi.saveCollection(ctx.boardId, {
    fields: [...existing, ...fieldsToAdd(input.fields, existing)],
    name,
    slug:
      typeof input.slug === "string" && input.slug.trim()
        ? slugify(input.slug)
        : (current?.slug ?? slugify(name)),
    ...(current ? { id: current.id } : {}),
  });
  return {
    collection: { fields: saved.fields, id: saved.id, name: saved.name },
  };
};

/** Plain paragraphs as the rich text field's HTML; HTML is kept as it is. */
const richText = (value: string): string =>
  value.trim().startsWith("<")
    ? value
    : value
        .split(BLANK_LINES)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => `<p>${p.replace(ESCAPE, (c) => ENTITIES[c] ?? c)}</p>`)
        .join("");

/** A value as the field stores it, or an error saying what it needs. */
const valueFor = (
  field: CmsField,
  raw: unknown,
  items: readonly CmsItem[]
): CmsValue => {
  if (raw === null || raw === undefined || raw === "") {
    return null;
  }
  switch (field.type) {
    case "toggle":
      return raw === true || raw === "true";
    case "number": {
      const n = Number(raw);
      if (!Number.isFinite(n)) {
        throw new Error(`${field.name} takes a number`);
      }
      return n;
    }
    case "richText":
      return richText(String(raw));
    case "select": {
      const words = String(raw).toLowerCase();
      const option = field.options?.find((o) => o.toLowerCase() === words);
      if (!option) {
        throw new Error(
          `${field.name} is one of: ${(field.options ?? []).join(", ")}`
        );
      }
      return option;
    }
    case "reference": {
      const words = String(raw);
      const target = items.find(
        (i) =>
          i.collectionId === field.collectionId &&
          (i.id === words || i.title.toLowerCase() === words.toLowerCase())
      );
      if (!target) {
        throw new Error(`${field.name}: no item "${words}" to point to`);
      }
      return target.id;
    }
    default:
      return String(raw);
  }
};

const valuesFor = (
  collection: CmsCollection,
  raw: unknown,
  items: readonly CmsItem[]
): Record<string, CmsValue> => {
  const out: Record<string, CmsValue> = {};
  for (const [key, value] of Object.entries((raw ?? {}) as Input)) {
    const field = collection.fields.find(
      (f) => f.id === key || f.name.toLowerCase() === key.toLowerCase()
    );
    if (!field) {
      throw new Error(
        `${collection.name} has no field ${key}. Its fields: ${collection.fields.map((f) => f.name).join(", ") || "none"}`
      );
    }
    out[field.id] = valueFor(field, value, items);
  }
  return out;
};

/** `published` when given; otherwise the item keeps its status, a new one a draft. */
const statusFor = (
  published: unknown,
  current: CmsItemStatus | undefined
): CmsItemStatus => {
  if (typeof published === "boolean") {
    return published ? "published" : "draft";
  }
  return current ?? "draft";
};

const saveItem = async (ctx: MemoryToolContext, input: Input) => {
  const { collections, items } = await siteCmsApi.load(ctx.boardId);
  const current =
    typeof input.itemId === "string"
      ? items.find((i) => i.id === input.itemId)
      : undefined;
  if (input.itemId && !current) {
    throw new Error(`There is no item ${String(input.itemId)}`);
  }
  const collection = collections.find(
    (c) => c.id === (current?.collectionId ?? input.collectionId)
  );
  if (!collection) {
    throw new Error("collectionId is required: call read_cms for the ids");
  }
  if (isSanityCollection(collection)) {
    throw new Error(`${collection.name} lives in Sanity; write it there`);
  }
  const title =
    typeof input.title === "string" && input.title.trim()
      ? input.title.trim()
      : current?.title;
  if (!title) {
    throw new Error("title is required for a new item");
  }
  const saved = await siteCmsApi.saveItem(ctx.boardId, {
    collectionId: collection.id,
    slug:
      typeof input.slug === "string" && input.slug.trim()
        ? slugify(input.slug)
        : (current?.slug ?? slugify(title)),
    sortOrder:
      current?.sortOrder ??
      items.filter((i) => i.collectionId === collection.id).length,
    status: statusFor(input.published, current?.status),
    title,
    values: {
      ...current?.values,
      ...valuesFor(collection, input.values, items),
    },
    ...(current ? { id: current.id } : {}),
  });
  return {
    item: {
      id: saved.id,
      slug: saved.slug,
      status: saved.status,
      title: saved.title,
    },
  };
};

const deleteItem = async (ctx: MemoryToolContext, input: Input) => {
  if (typeof input.itemId !== "string") {
    throw new Error("itemId is required");
  }
  await siteCmsApi.deleteItem(ctx.boardId, input.itemId);
  return { deleted: input.itemId };
};

export const CMS_TOOLS: Record<
  "delete_cms_item" | "read_cms" | "save_cms_collection" | "save_cms_item",
  (ctx: MemoryToolContext, input: Input) => Promise<unknown>
> = {
  delete_cms_item: deleteItem,
  read_cms: readCms,
  save_cms_collection: saveCollection,
  save_cms_item: saveItem,
};
