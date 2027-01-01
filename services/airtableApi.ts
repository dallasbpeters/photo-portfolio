import type {
  AirtableBase,
  AirtableContent,
  AirtableTable,
  KitAirtable,
} from "../config/airtable";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/** A brand kit's Airtable table (api/_lib/kitAirtable.ts). */

/** Another table to read in place of the kit's own. Studio only. */
type OtherTable = Pick<KitAirtable, "baseId" | "tableId"> | null;

const tableBody = (table: OtherTable | undefined) =>
  table ? { baseId: table.baseId, tableId: table.tableId } : {};

const call = async <T>(
  kitId: string,
  action: string,
  fallback: string,
  body: Record<string, unknown> = {}
): Promise<T> => {
  const res = await fetch(`${apiBase()}/api/collections`, {
    body: JSON.stringify({ ...body, action: `portal.${action}`, kitId }),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

export const airtableApi = {
  bases: (kitId: string) =>
    call<AirtableBase[]>(kitId, "airtableBases", "Could not load the bases"),
  link: (kitId: string) =>
    call<{ link: KitAirtable | null; ready: boolean }>(
      kitId,
      "airtable",
      "Could not load the brand's Airtable"
    ),
  picture: (
    kitId: string,
    recordId: string,
    pictureId: string,
    table?: OtherTable
  ) =>
    call<{ url: string }>(
      kitId,
      "airtablePicture",
      "Could not get the picture",
      {
        ...tableBody(table),
        pictureId,
        recordId,
      }
    ),
  records: (kitId: string, table?: OtherTable) =>
    call<AirtableContent>(
      kitId,
      "airtableRecords",
      "Could not load the Airtable rows",
      tableBody(table)
    ),
  saveLink: (kitId: string, baseId: string, tableId: string) =>
    call<KitAirtable>(kitId, "airtableLinkSave", "Could not link the table", {
      baseId,
      tableId,
    }),
  tables: (kitId: string, baseId: string) =>
    call<AirtableTable[]>(
      kitId,
      "airtableTables",
      "Could not load the tables",
      {
        baseId,
      }
    ),
  unlink: (kitId: string) =>
    call<{ link: null }>(kitId, "airtableUnlink", "Could not unlink the table"),
};

/** A collection's images sent to a table (api/_lib/imagesAirtable.ts). */
const imagesCall = async <T>(
  action: string,
  fallback: string,
  body: Record<string, unknown> = {}
): Promise<T> => {
  const res = await fetch(`${apiBase()}/api/collections`, {
    body: JSON.stringify({ ...body, action: `images.${action}` }),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

export const imagesAirtableApi = {
  bases: () =>
    imagesCall<AirtableBase[]>("airtableBases", "Could not load the bases"),
  send: (collectionId: string, baseId: string, tableId: string) =>
    imagesCall<{ added: number; skipped: number; updated: number }>(
      "airtable",
      "Could not send the images to Airtable",
      { baseId, collectionId, tableId }
    ),
  tables: (baseId: string) =>
    imagesCall<AirtableTable[]>("airtableTables", "Could not load the tables", {
      baseId,
    }),
};
