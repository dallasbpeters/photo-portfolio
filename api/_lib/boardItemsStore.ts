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

/**
 * Replaces the board's items with the set the canvas is holding.
 *
 * The canvas owns the whole arrangement, so it saves the arrangement — moving
 * one item can change another's stacking order, and reconciling per-item deltas
 * across a drag would be far more code for a board of a few dozen items.
 * Anything absent from the payload was deleted on the canvas.
 */
export async function replaceItems(
  sql: Sql,
  boardId: string,
  items: IncomingItem[]
) {
  const keptIds = items.map((i) => i.id);

  // Delete first so an item dragged out is gone even if nothing is re-inserted.
  if (keptIds.length > 0) {
    await sql`
      DELETE FROM board_items
      WHERE board_id = ${boardId} AND NOT (id = ANY(${keptIds}::uuid[]))
    `;
  } else {
    await sql`DELETE FROM board_items WHERE board_id = ${boardId}`;
  }

  for (const item of items) {
    // One upsert covers both cases because the client owns identity. Having the
    // server mint ids meant the canvas had to adopt them from the response,
    // which overwrote whatever had been typed while the request was in flight.
    // Geometry, body and settings update; a source never does; kind only
    // text ⇄ drawing (vector outlines, their undo). An id from another board
    // updates nothing rather than being stolen into this one.
    //
    // `result`, `run_state` and `run_error` are absent from the SET list on
    // purpose, and must stay absent. The canvas saves on a debounce while a
    // generation can take two minutes, so a save already in flight when a
    // result lands would write back the pre-run copy and erase work that has
    // been paid for. Those three columns belong to POST /api/boards/:id/run.
    // biome-ignore lint/performance/noAwaitInLoops: the HTTP driver has no multi-statement batch, and a board is bounded at MAX_ITEMS
    await sql`
      INSERT INTO board_items (
        id, board_id, kind, photo_id, image_url, thumb_url,
        credit_name, credit_url, body, font_size,
        node_type, config, text_style,
        x, y, width, height, z_index, rotation
      ) VALUES (
        ${item.id}, ${boardId}, ${item.kind}, ${item.photoId}, ${item.imageUrl},
        ${item.thumbUrl}, ${item.creditName}, ${item.creditUrl}, ${item.body},
        ${item.fontSize},
        ${item.nodeType}, ${item.config === null ? null : JSON.stringify(item.config)},
        ${item.textStyle === null ? null : JSON.stringify(item.textStyle)},
        ${item.x}, ${item.y}, ${item.width}, ${item.height}, ${item.z}, ${item.rotation}
      )
      ON CONFLICT (id) DO UPDATE
      SET kind = CASE WHEN board_items.kind IN ('text', 'drawing') AND EXCLUDED.kind
            IN ('text', 'drawing') THEN EXCLUDED.kind ELSE board_items.kind END,
          x = EXCLUDED.x, y = EXCLUDED.y, width = EXCLUDED.width,
          height = EXCLUDED.height, z_index = EXCLUDED.z_index, body = EXCLUDED.body,
          font_size = EXCLUDED.font_size, config = EXCLUDED.config,
          text_style = EXCLUDED.text_style, rotation = EXCLUDED.rotation
      WHERE board_items.board_id = ${boardId}
    `;
  }
}
