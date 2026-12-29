import type { IncomingItem } from "./boardItemParse.js";
import type { BoardItemRow } from "./boards.js";
import type { getSql } from "./db.js";

/**
 * A board's items, read and written: shared by the board's own save
 * (api/boards/[id].ts), a visitor's edit and a restore from its history
 * (boardVersions.ts), so all three write the same columns the same way.
 */

type Sql = ReturnType<typeof getSql>;

export const loadItems = async (
  sql: Sql,
  boardId: string
): Promise<BoardItemRow[]> => {
  const rows = (await sql`
    SELECT i.id, i.kind, i.photo_id, i.image_url, i.thumb_url,
           i.credit_name, i.credit_url, i.body, i.font_size,
           i.node_type, i.config, i.result, i.run_state, i.run_error,
           i.text_style, i.rotation,
           i.x, i.y, i.width, i.height, i.z_index, i.created_at,
           i.recipe_use_id,
           p.url AS photo_url
    FROM board_items i
    LEFT JOIN photos p ON p.id = i.photo_id
    WHERE i.board_id = ${boardId}
    ORDER BY i.z_index ASC, i.created_at ASC
  `) as BoardItemRow[];

  return rows;
};

/** Rows for jsonb_to_recordset, in the columns the save writes. */
const itemRecord = (item: IncomingItem) => ({
  body: item.body,
  config: item.config,
  credit_name: item.creditName,
  credit_url: item.creditUrl,
  font_size: item.fontSize,
  height: item.height,
  id: item.id,
  image_url: item.imageUrl,
  kind: item.kind,
  node_type: item.nodeType,
  photo_id: item.photoId,
  rotation: item.rotation,
  text_style: item.textStyle,
  thumb_url: item.thumbUrl,
  width: item.width,
  x: item.x,
  y: item.y,
  z_index: item.z,
});

/**
 * One row per id, the last one winning, as the old one-upsert-per-item loop
 * behaved. A single INSERT … ON CONFLICT cannot touch the same row twice, so a
 * duplicate (a drop handler that ran twice) would otherwise fail the save.
 */
export const lastPerId = <T extends { id: string }>(rows: T[]): T[] => [
  ...new Map(rows.map((row) => [row.id, row])).values(),
];

/**
 * The statements that replace the board's items with the set the canvas is
 * holding, to run inside one transaction (see replaceItems).
 *
 * The canvas owns the whole arrangement, so it saves the arrangement — moving
 * one item can change another's stacking order, and reconciling per-item deltas
 * across a drag would be far more code for a board of a few dozen items.
 * Anything absent from the payload was deleted on the canvas.
 *
 * Two statements whatever the board's size. It used to be one upsert per item,
 * each its own HTTP round trip with no transaction around them: a 60-item save
 * took seconds, which made saves overlap, and a request that died part way
 * left the board half written — some items moved, others not, wires gone.
 */
export const replaceItemsQueries = (
  sql: Sql,
  boardId: string,
  items: IncomingItem[]
) => {
  const unique = lastPerId(items);
  const keptIds = unique.map((i) => i.id);
  // Delete first so an item dragged out is gone even if nothing is re-inserted.
  const remove =
    keptIds.length > 0
      ? sql`
          DELETE FROM board_items
          WHERE board_id = ${boardId} AND NOT (id = ANY(${keptIds}::uuid[]))
        `
      : sql`DELETE FROM board_items WHERE board_id = ${boardId}`;
  if (unique.length === 0) {
    return [remove];
  }
  // One upsert covers both cases because the client owns identity. Having the
  // server mint ids meant the canvas had to adopt them from the response,
  // which overwrote whatever had been typed while the request was in flight.
  // Geometry, body and settings update; a source never does, except a
  // linked brand logo (config.kitLogo), whose Light, Dark and Auto swap the
  // picture for the kit's other version (config/logoSet.ts); kind only
  // text ⇄ drawing (vector outlines, their undo). An id from another board
  // updates nothing rather than being stolen into this one.
  //
  // `result`, `run_state` and `run_error` are absent from the SET list on
  // purpose, and must stay absent. The canvas saves on a debounce while a
  // generation can take two minutes, so a save already in flight when a
  // result lands would write back the pre-run copy and erase work that has
  // been paid for. Those three columns belong to POST /api/boards/:id/run.
  const upsert = sql`
    INSERT INTO board_items (
      id, board_id, kind, photo_id, image_url, thumb_url,
      credit_name, credit_url, body, font_size,
      node_type, config, text_style,
      x, y, width, height, z_index, rotation
    )
    SELECT r.id, ${boardId}::uuid, r.kind, r.photo_id, r.image_url, r.thumb_url,
           r.credit_name, r.credit_url, r.body, r.font_size,
           r.node_type, r.config, r.text_style,
           r.x, r.y, r.width, r.height, r.z_index, r.rotation
    FROM jsonb_to_recordset(${JSON.stringify(unique.map(itemRecord))}::jsonb) AS r(
      id uuid, kind text, photo_id uuid, image_url text, thumb_url text,
      credit_name text, credit_url text, body text, font_size double precision,
      node_type text, config jsonb, text_style jsonb,
      x double precision, y double precision, width double precision,
      height double precision, z_index integer, rotation double precision
    )
    ON CONFLICT (id) DO UPDATE
    SET kind = CASE WHEN board_items.kind IN ('text', 'drawing') AND EXCLUDED.kind
          IN ('text', 'drawing') THEN EXCLUDED.kind ELSE board_items.kind END,
        x = EXCLUDED.x, y = EXCLUDED.y, width = EXCLUDED.width,
        height = EXCLUDED.height, z_index = EXCLUDED.z_index, body = EXCLUDED.body,
        font_size = EXCLUDED.font_size, config = EXCLUDED.config,
        image_url = CASE WHEN EXCLUDED.config ? 'kitLogo'
          AND EXCLUDED.image_url IS NOT NULL
          THEN EXCLUDED.image_url ELSE board_items.image_url END,
        thumb_url = CASE WHEN EXCLUDED.config ? 'kitLogo'
          AND EXCLUDED.image_url IS NOT NULL
          THEN EXCLUDED.image_url ELSE board_items.thumb_url END,
        text_style = EXCLUDED.text_style, rotation = EXCLUDED.rotation
    WHERE board_items.board_id = ${boardId}
  `;
  return [remove, upsert];
};

/**
 * Replaces the board's items, all or nothing: the statements go to the
 * database as one transaction in one request.
 */
export async function replaceItems(
  sql: Sql,
  boardId: string,
  items: IncomingItem[]
) {
  await sql.transaction(replaceItemsQueries(sql, boardId, items));
}
