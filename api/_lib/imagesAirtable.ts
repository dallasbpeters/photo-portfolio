import type { AirtableField, AirtableTable } from "../../config/airtable.js";
import {
  AIRTABLE_ID,
  AirtableError,
  createRecords,
  listBases,
  listRawRecords,
  listTables,
  type RawRecord,
  updateRecords,
} from "./airtable.js";
import type { getSql } from "./db.js";
import { type ApiImage, collectionImages } from "./imagesApi.js";

/**
 * Sends a collection's images to an Airtable table: one row per image.
 * Admin only, through /api/collections (the project is at its function limit):
 *
 *   { action: "images.airtableBases" }                     the studio's bases
 *   { action: "images.airtableTables", baseId }            a base's tables
 *   { action: "images.airtable", collectionId, baseId, tableId }
 *       → { added, updated, skipped }
 *
 * The table needs an Attachment field for the picture. Other cells fill
 * when the table has them: the primary field takes the title, a URL field
 * the image's address, and fields named Description, Colors, Alt text,
 * Width and Height take those. A text field named "Image ID" takes the
 * image's id, so a row stays that image's row.
 *
 * Sending again adds the new images and updates the changed ones. A row is
 * an image's row when its Image ID matches, or (for rows sent before Image
 * ID) when its address is in the URL field or its id is in an attachment's
 * file name. When the address in the URL field is not the image's address,
 * the picture was edited: the row gets the new picture, address and size.
 */

type Sql = ReturnType<typeof getSql>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** More than this in one press would outrun the function's time. */
export const MAX_SEND = 500;

const TEXT_TYPES = new Set(["singleLineText", "multilineText", "richText"]);
const EXTENSION = /\.([a-z0-9]{2,5})(?:\?|$)/i;

export interface ImageFields {
  alt?: string;
  colors?: string;
  description?: string;
  height?: string;
  imageId?: string;
  name?: string;
  picture: string;
  url?: string;
  width?: string;
}

const named = (
  fields: AirtableField[],
  names: string[],
  types: Set<string>
): string | undefined =>
  fields.find(
    (f) => names.includes(f.name.trim().toLowerCase()) && types.has(f.type)
  )?.id;

/** Which field takes what, or a reason the table can't take images. */
export const fieldsFor = (table: AirtableTable): ImageFields | string => {
  const picture = table.fields.find((f) => f.type === "multipleAttachments");
  if (!picture) {
    return `"${table.name}" has no Attachment field. Add one for the pictures.`;
  }
  const primary = table.fields.find((f) => f.id === table.primaryFieldId);
  const numbers = new Set(["number"]);
  return {
    alt: named(table.fields, ["alt", "alt text"], TEXT_TYPES),
    colors: named(table.fields, ["colors", "colours"], TEXT_TYPES),
    description: named(table.fields, ["description"], TEXT_TYPES),
    height: named(table.fields, ["height"], numbers),
    imageId: named(table.fields, ["image id"], TEXT_TYPES),
    name: primary && TEXT_TYPES.has(primary.type) ? primary.id : undefined,
    picture: picture.id,
    url:
      table.fields.find((f) => f.type === "url")?.id ??
      named(table.fields, ["url", "link", "image url"], TEXT_TYPES),
    width: named(table.fields, ["width"], numbers),
  };
};

/** The file name Airtable keeps: readable, ending in the image's id. */
export const fileNameOf = (image: ApiImage): string => {
  const ext = EXTENSION.exec(image.url)?.[1]?.toLowerCase() ?? "jpg";
  const base = (image.title ?? "image").replace(/[\\/:*?"<>|]+/g, "-").trim();
  return `${base.slice(0, 80) || "image"} ${image.id}.${ext}`;
};

/** One image as a row's cells, by field id. */
export const rowOf = (
  image: ApiImage,
  fields: ImageFields
): Record<string, unknown> => {
  const row: Record<string, unknown> = {
    [fields.picture]: [{ filename: fileNameOf(image), url: image.url }],
  };
  const put = (id: string | undefined, value: unknown) => {
    if (id && value !== null && value !== undefined && value !== "") {
      row[id] = value;
    }
  };
  put(fields.imageId, image.id);
  put(fields.name, image.title ?? fileNameOf(image));
  put(fields.url, image.url);
  put(fields.description, image.description);
  put(fields.colors, image.colors.join(", "));
  put(fields.alt, image.alt);
  put(fields.width, image.width);
  put(fields.height, image.height);
  return row;
};

const textOf = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const fileNames = (value: unknown): string[] =>
  Array.isArray(value)
    ? value
        .map((file) => (file as { filename?: unknown }).filename)
        .filter((name): name is string => typeof name === "string")
    : [];

/** Finds the row an image already has, if any. */
export const rowFinder = (rows: RawRecord[], fields: ImageFields) => {
  const byId = new Map<string, RawRecord>();
  if (fields.imageId) {
    for (const row of rows) {
      const id = textOf(row.fields[fields.imageId]);
      if (id) {
        byId.set(id, row);
      }
    }
  }
  return (image: ApiImage): RawRecord | undefined =>
    byId.get(image.id) ??
    rows.find(
      (row) =>
        (fields.url && textOf(row.fields[fields.url]) === image.url) ||
        fileNames(row.fields[fields.picture]).some((name) =>
          name.includes(image.id)
        )
    );
};

/** The cells of an image's row that are out of date. Empty: nothing to do. */
export const changesFor = (
  image: ApiImage,
  row: RawRecord,
  fields: ImageFields
): Record<string, unknown> => {
  const changes: Record<string, unknown> = {};
  if (fields.imageId && textOf(row.fields[fields.imageId]) !== image.id) {
    changes[fields.imageId] = image.id;
  }
  if (fields.url && textOf(row.fields[fields.url]) !== image.url) {
    const fresh = rowOf(image, fields);
    for (const id of [
      fields.picture,
      fields.url,
      fields.width,
      fields.height,
    ]) {
      if (id && id in fresh) {
        changes[id] = fresh[id];
      }
    }
  }
  return changes;
};

/** What one press does: rows to add, rows to change, and how many are fine. */
export const planSend = (
  images: ApiImage[],
  rows: RawRecord[],
  fields: ImageFields
) => {
  const find = rowFinder(rows, fields);
  const create: Record<string, unknown>[] = [];
  const update: RawRecord[] = [];
  for (const image of images) {
    if (create.length + update.length >= MAX_SEND) {
      break;
    }
    const row = find(image);
    if (!row) {
      create.push(rowOf(image, fields));
      continue;
    }
    const changes = changesFor(image, row, fields);
    if (Object.keys(changes).length > 0) {
      update.push({ fields: changes, id: row.id });
    }
  }
  return {
    create,
    skipped: images.length - create.length - update.length,
    update,
  };
};

const idOf = (value: unknown, prefix: string): string => {
  const id = typeof value === "string" ? value.trim() : "";
  return AIRTABLE_ID.test(id) && id.startsWith(prefix) ? id : "";
};

const send = async (sql: Sql, body: Record<string, unknown>) => {
  const collectionId =
    typeof body.collectionId === "string" && UUID.test(body.collectionId)
      ? body.collectionId
      : "";
  const baseId = idOf(body.baseId, "app");
  const tableId = idOf(body.tableId, "tbl");
  if (!(collectionId && baseId && tableId)) {
    return {
      body: { error: "Pick a collection, a base and a table" },
      status: 400,
    };
  }
  const table = (await listTables(baseId)).find((t) => t.id === tableId);
  if (!table) {
    return { body: { error: "Airtable can't find that table." }, status: 404 };
  }
  const fields = fieldsFor(table);
  if (typeof fields === "string") {
    return { body: { error: fields }, status: 422 };
  }
  const images = (await collectionImages(sql, collectionId)).filter(
    (image) => image.kind === "image"
  );
  const plan = planSend(images, await listRawRecords(baseId, tableId), fields);
  const updated = await updateRecords(baseId, tableId, plan.update);
  const added = await createRecords(baseId, tableId, plan.create);
  return {
    body: { added, skipped: plan.skipped, updated },
    status: 200,
  };
};

export const isImagesAirtableAction = (body: Record<string, unknown>) =>
  typeof body.action === "string" && body.action.startsWith("images.airtable");

export const imagesAirtableAction = async (
  sql: Sql,
  body: Record<string, unknown>
): Promise<{ body: unknown; status: number }> => {
  try {
    switch (body.action) {
      case "images.airtableBases":
        return { body: await listBases(), status: 200 };
      case "images.airtableTables": {
        const baseId = idOf(body.baseId, "app");
        return baseId
          ? { body: await listTables(baseId), status: 200 }
          : { body: { error: "Pick a base" }, status: 400 };
      }
      case "images.airtable":
        return await send(sql, body);
      default:
        return { body: { error: "Unknown Airtable action" }, status: 400 };
    }
  } catch (e) {
    if (e instanceof AirtableError) {
      return { body: { error: e.message }, status: e.status };
    }
    throw e;
  }
};
