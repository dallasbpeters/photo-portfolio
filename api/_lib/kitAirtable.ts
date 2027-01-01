import type { KitAirtable } from "../../config/airtable.js";
import {
  AIRTABLE_ID,
  AirtableError,
  hasAirtable,
  listBases,
  listRecords,
  listTables,
  pictureAddress,
} from "./airtable.js";
import type { Answer } from "./clientPortal.js";
import { persistGenerated } from "./persistGenerated.js";
import {
  ok,
  refuse,
  type Session,
  type Sql,
  text,
  UUID,
} from "./printCommon.js";

/**
 * A brand kit's Airtable table (docs/plans/airtable.md), through the client
 * portal's route (the project is at its function limit):
 *
 *   portal.airtable          the kit's table, and whether Airtable is set up
 *   portal.airtableBases     the studio's bases (admin only)
 *   portal.airtableTables    a base's tables and fields (admin only)
 *   portal.airtableLinkSave  points the kit at a table (admin only)
 *   portal.airtableUnlink    takes the link away (admin only)
 *   portal.airtableRecords   the kit's table: its fields and rows
 *   portal.airtablePicture   a row's picture, copied to Blob once
 *
 * A client sees only their own brand's table: the rows a design of theirs
 * can use. Only the studio picks which table that is. The studio may also read
 * another table, by sending its baseId and tableId (Covers does): the kit
 * keeps the one it is linked to.
 */

const STUDIO_ONLY = new Set([
  "portal.airtableBases",
  "portal.airtableTables",
  "portal.airtableLinkSave",
  "portal.airtableUnlink",
]);

export const isAirtableAction = (body: Record<string, unknown>): boolean =>
  typeof body.action === "string" && body.action.startsWith("portal.airtable");

const idOf = (value: unknown, prefix: string): string => {
  const id = text(value, 17);
  return AIRTABLE_ID.test(id) && id.startsWith(prefix) ? id : "";
};

interface LinkRow {
  base_id: string;
  label: string;
  pictures: Record<string, string>;
  table_id: string;
}

const linkOf = async (sql: Sql, kitId: string): Promise<LinkRow | null> => {
  const rows = (await sql`
    SELECT base_id, table_id, label, pictures FROM kit_airtable
    WHERE kit_id = ${kitId}`) as LinkRow[];
  return rows[0] ?? null;
};

const shown = (row: LinkRow | null): KitAirtable | null =>
  row ? { baseId: row.base_id, label: row.label, tableId: row.table_id } : null;

const saveLink = async (
  sql: Sql,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const baseId = idOf(body.baseId, "app");
  const tableId = idOf(body.tableId, "tbl");
  if (!(baseId && tableId)) {
    return refuse(400, "Pick a base and a table");
  }
  // Asked of Airtable, so only a table the token can read is linked.
  const table = (await listTables(baseId)).find((t) => t.id === tableId);
  if (!table) {
    return refuse(404, "That table isn't in the base");
  }
  const base = (await listBases()).find((b) => b.id === baseId);
  const label = `${base?.name ?? "Base"} / ${table.name}`.slice(0, 200);
  await sql`
    INSERT INTO kit_airtable (kit_id, base_id, table_id, label)
    VALUES (${kitId}, ${baseId}, ${tableId}, ${label})
    ON CONFLICT (kit_id) DO UPDATE SET
      base_id = EXCLUDED.base_id, table_id = EXCLUDED.table_id,
      label = EXCLUDED.label, updated_at = now()`;
  return ok({ baseId, label, tableId } satisfies KitAirtable);
};

/** The table the studio asked for by id, or null for the kit's own. */
const askedTable = (
  body: Record<string, unknown>
): Pick<LinkRow, "base_id" | "table_id"> | null => {
  const baseId = idOf(body.baseId, "app");
  const tableId = idOf(body.tableId, "tbl");
  return baseId && tableId ? { base_id: baseId, table_id: tableId } : null;
};

const records = async (
  sql: Sql,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const link = askedTable(body) ?? (await linkOf(sql, kitId));
  if (!link) {
    return refuse(404, "This brand has no Airtable table yet");
  }
  const [tables, rows] = await Promise.all([
    listTables(link.base_id),
    listRecords(link.base_id, link.table_id),
  ]);
  const table = tables.find((t) => t.id === link.table_id);
  if (!table) {
    return refuse(404, "That Airtable table is gone");
  }
  return ok({
    fields: table.fields,
    primaryFieldId: table.primaryFieldId,
    records: rows,
  });
};

/** A picture from the kit's table, kept in Blob: Airtable's address expires. */
const picture = async (
  sql: Sql,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const recordId = idOf(body.recordId, "rec");
  const pictureId = idOf(body.pictureId, "att");
  if (!(recordId && pictureId)) {
    return refuse(400, "Pick a picture");
  }
  const link = await linkOf(sql, kitId);
  const table = askedTable(body) ?? link;
  if (!table) {
    return refuse(404, "This brand has no Airtable table yet");
  }
  const kept = link?.pictures[pictureId];
  if (kept) {
    return ok({ url: kept });
  }
  // Found in the row itself, so no other base's picture can be asked for.
  const address = await pictureAddress(
    table.base_id,
    table.table_id,
    recordId,
    pictureId
  );
  if (!address) {
    return refuse(404, "That picture isn't in the row any more");
  }
  const url = await persistGenerated(address, `airtable/${kitId}`, null, true);
  await sql`
    UPDATE kit_airtable
    SET pictures = pictures || jsonb_build_object(${pictureId}::text, ${url}::text)
    WHERE kit_id = ${kitId}`;
  return ok({ url });
};

const answer = async (
  sql: Sql,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  switch (body.action) {
    case "portal.airtable":
      return ok({
        link: shown(await linkOf(sql, kitId)),
        ready: hasAirtable(),
      });
    case "portal.airtableBases":
      return ok(await listBases());
    case "portal.airtableTables": {
      const baseId = idOf(body.baseId, "app");
      return baseId ? ok(await listTables(baseId)) : refuse(400, "Pick a base");
    }
    case "portal.airtableLinkSave":
      return await saveLink(sql, kitId, body);
    case "portal.airtableUnlink":
      await sql`DELETE FROM kit_airtable WHERE kit_id = ${kitId}`;
      return ok({ link: null });
    case "portal.airtableRecords":
      return await records(sql, kitId, body);
    case "portal.airtablePicture":
      return await picture(sql, kitId, body);
    default:
      return refuse(400, "Unknown Airtable action");
  }
};

export const airtableAction = async (
  sql: Sql,
  user: Session,
  body: Record<string, unknown>,
  mayOpen: (kitId: string) => Promise<boolean>
): Promise<Answer> => {
  const kitId = text(body.kitId, 36);
  if (!(UUID.test(kitId) && (await mayOpen(kitId)))) {
    return refuse(403, "That brand isn't shared with you");
  }
  if (STUDIO_ONLY.has(String(body.action)) && user.role !== "admin") {
    return refuse(403, "Only the studio can do that");
  }
  const reads = !STUDIO_ONLY.has(String(body.action));
  if (reads && (body.baseId || body.tableId) && user.role !== "admin") {
    return refuse(403, "Only the studio can pick a table");
  }
  try {
    return await answer(sql, kitId, body);
  } catch (err) {
    if (err instanceof AirtableError) {
      return refuse(err.status, err.message);
    }
    throw err;
  }
};
