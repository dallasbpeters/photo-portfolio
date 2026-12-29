import type {
  AirtableBase,
  AirtableField,
  AirtableRecord,
  AirtableTable,
  AirtableValue,
} from "../../config/airtable.js";

/**
 * The studio's Airtable, through one token (AIRTABLE_TOKEN in Doppler).
 * Reading needs data.records:read and schema.bases:read; sending images to
 * a table (imagesAirtable.ts) also needs data.records:write.
 * Fields are keyed by id, so a renamed field keeps its links.
 */

const API = "https://api.airtable.com/v0";
const MAX_PAGES = 5;

export class AirtableError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const tokenOf = (): string => {
  const token = process.env.AIRTABLE_TOKEN?.trim();
  if (!token) {
    throw new AirtableError(503, "Airtable is not set up yet.");
  }
  return token;
};

export const hasAirtable = (): boolean =>
  Boolean(process.env.AIRTABLE_TOKEN?.trim());

const get = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${tokenOf()}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (res.status === 401 || res.status === 403) {
    throw new AirtableError(
      502,
      "Airtable refused the studio's token. Check its scopes and bases."
    );
  }
  if (res.status === 404) {
    throw new AirtableError(404, "Airtable can't find that base or table.");
  }
  if (res.status === 422) {
    const why = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throw new AirtableError(
      422,
      why.error?.message ?? "Airtable refused those values."
    );
  }
  if (!res.ok) {
    throw new AirtableError(502, `Airtable answered ${res.status}.`);
  }
  return (await res.json()) as T;
};

/** Ids Airtable makes: "app…", "tbl…", "fld…", "rec…", "att…". */
export const AIRTABLE_ID = /^(app|tbl|fld|rec|att)[A-Za-z0-9]{14}$/;

/** Each page in turn, up to MAX_PAGES: Airtable gives an offset for the next. */
const allPages = async <T>(
  pageAt: (offset: string) => Promise<{ items: T[]; offset?: string }>,
  page = 0,
  offset = ""
): Promise<T[]> => {
  const found = await pageAt(offset);
  if (!found.offset || page + 1 >= MAX_PAGES) {
    return found.items;
  }
  return [...found.items, ...(await allPages(pageAt, page + 1, found.offset))];
};

export const listBases = (): Promise<AirtableBase[]> =>
  allPages(async (offset) => {
    const found = await get<{
      bases: { id: string; name: string }[];
      offset?: string;
    }>(`/meta/bases${offset ? `?offset=${encodeURIComponent(offset)}` : ""}`);
    return {
      items: found.bases.map(({ id, name }) => ({ id, name })),
      offset: found.offset,
    };
  });

export const listTables = async (baseId: string): Promise<AirtableTable[]> => {
  const { tables } = await get<{
    tables: {
      fields: AirtableField[];
      id: string;
      name: string;
      primaryFieldId: string;
    }[];
  }>(`/meta/bases/${baseId}/tables`);
  return tables.map((t) => ({
    fields: t.fields.map(({ id, name, type }) => ({ id, name, type })),
    id: t.id,
    name: t.name,
    primaryFieldId: t.primaryFieldId,
  }));
};

interface RawAttachment {
  filename?: string;
  id: string;
  thumbnails?: { large?: { url: string } };
  type?: string;
  url: string;
}

const isAttachment = (value: unknown): value is RawAttachment =>
  typeof value === "object" &&
  value !== null &&
  "id" in value &&
  "url" in value &&
  typeof value.url === "string";

/** Any cell as words: lists joined, people and barcodes by their name. */
const wordsOf = (value: unknown): string => {
  if (value === null || value === undefined) {
    return "";
  }
  if (Array.isArray(value)) {
    return value.map(wordsOf).filter(Boolean).join(", ");
  }
  if (typeof value === "object") {
    const named = value as { email?: unknown; name?: unknown; text?: unknown };
    return wordsOf(named.name ?? named.text ?? named.email ?? "");
  }
  return String(value);
};

/** A cell as text, or as its first picture. */
export const cellValue = (value: unknown): AirtableValue | null => {
  if (Array.isArray(value) && value.some(isAttachment)) {
    const picture = value.find(
      (v): v is RawAttachment =>
        isAttachment(v) && Boolean(v.type?.startsWith("image/"))
    );
    return picture
      ? {
          kind: "picture",
          pictureId: picture.id,
          preview: picture.thumbnails?.large?.url ?? picture.url,
        }
      : null;
  }
  const text = wordsOf(value).trim();
  return text ? { kind: "text", text } : null;
};

const recordOf = (raw: {
  fields: Record<string, unknown>;
  id: string;
}): AirtableRecord => {
  const values: Record<string, AirtableValue> = {};
  for (const [fieldId, cell] of Object.entries(raw.fields)) {
    const value = cellValue(cell);
    if (value) {
      values[fieldId] = value;
    }
  }
  return { id: raw.id, values };
};

/** The table's rows, up to five pages of a hundred. */
export const listRecords = (
  baseId: string,
  tableId: string
): Promise<AirtableRecord[]> =>
  allPages(async (offset) => {
    const query = new URLSearchParams({
      pageSize: "100",
      returnFieldsByFieldId: "true",
    });
    if (offset) {
      query.set("offset", offset);
    }
    const found = await get<{
      offset?: string;
      records: { fields: Record<string, unknown>; id: string }[];
    }>(`/${baseId}/${tableId}?${query}`);
    return { items: found.records.map(recordOf), offset: found.offset };
  });

/** One picture's current address, found in its row. */
export const pictureAddress = async (
  baseId: string,
  tableId: string,
  recordId: string,
  pictureId: string
): Promise<string | null> => {
  const raw = await get<{ fields: Record<string, unknown> }>(
    `/${baseId}/${tableId}/${recordId}?returnFieldsByFieldId=true`
  );
  for (const cell of Object.values(raw.fields)) {
    if (Array.isArray(cell)) {
      const found = cell.find(
        (v): v is RawAttachment => isAttachment(v) && v.id === pictureId
      );
      if (found) {
        return found.url;
      }
    }
  }
  return null;
};

/** A row as Airtable sends it, by field id, cells untouched. */
export interface RawRecord {
  fields: Record<string, unknown>;
  id: string;
}

/** The table's rows with their cells as sent, up to five pages of a hundred. */
export const listRawRecords = (
  baseId: string,
  tableId: string
): Promise<RawRecord[]> =>
  allPages(async (offset) => {
    const query = new URLSearchParams({
      pageSize: "100",
      returnFieldsByFieldId: "true",
    });
    if (offset) {
      query.set("offset", offset);
    }
    const found = await get<{ offset?: string; records: RawRecord[] }>(
      `/${baseId}/${tableId}?${query}`
    );
    return { items: found.records, offset: found.offset };
  });

/** Airtable takes ten rows a request, and five requests a second. */
const BATCH = 10;
const PAUSE_MS = 250;

/**
 * Adds rows to a table, ten at a time. Each row is its cells by field id.
 * An attachment cell is `[{ url, filename }]`: Airtable fetches the file.
 */
const writeRecords = async (
  baseId: string,
  tableId: string,
  records: { fields: Record<string, unknown>; id?: string }[],
  method: "PATCH" | "POST"
): Promise<number> => {
  let done = 0;
  for (let start = 0; start < records.length; start += BATCH) {
    if (start > 0) {
      // biome-ignore lint/performance/noAwaitInLoops: Airtable's rate limit.
      await new Promise((wait) => setTimeout(wait, PAUSE_MS));
    }
    const { records: written } = await get<{ records: RawRecord[] }>(
      `/${baseId}/${tableId}`,
      {
        body: JSON.stringify({
          records: records.slice(start, start + BATCH),
          typecast: true,
        }),
        method,
      }
    );
    done += written.length;
  }
  return done;
};

export const createRecords = (
  baseId: string,
  tableId: string,
  rows: Record<string, unknown>[]
): Promise<number> =>
  writeRecords(
    baseId,
    tableId,
    rows.map((fields) => ({ fields })),
    "POST"
  );

/** Changes only the cells given; the row's other cells stay. */
export const updateRecords = (
  baseId: string,
  tableId: string,
  rows: RawRecord[]
): Promise<number> => writeRecords(baseId, tableId, rows, "PATCH");
