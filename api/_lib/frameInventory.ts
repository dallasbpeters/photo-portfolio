import {
  framesOf,
  type InventoryBox,
  type InventoryFrame,
} from "../../config/frameInventory.js";
import type { getSql } from "./db.js";

type Sql = ReturnType<typeof getSql>;

interface Row extends InventoryBox {
  board_id: string;
  board_title: string;
  board_updated_at: Date | string;
  image_url: string | null;
  photo_url: string | null;
  result: { url?: string } | null;
  thumb_url: string | null;
}

/**
 * Every frame on every board, for GET /api/boards?frames=1.
 *
 * Reads only what a frame's row needs: geometry to work out what each frame
 * holds, and the pictures that could stand in as its thumbnail. One query for
 * the lot rather than one per board.
 */
export async function allFrames(sql: Sql): Promise<InventoryFrame[]> {
  const rows = (await sql`
    SELECT i.id, i.board_id, i.kind, i.body, i.config, i.x, i.y, i.width,
           i.height, i.image_url, i.thumb_url, i.result,
           p.url AS photo_url, b.title AS board_title,
           b.updated_at AS board_updated_at
    FROM board_items i
    JOIN boards b ON b.id = i.board_id
    LEFT JOIN photos p ON p.id = i.photo_id
    WHERE i.board_id IN (
      SELECT board_id FROM board_items WHERE kind = 'frame'
    )
    ORDER BY b.updated_at DESC
  `) as Row[];

  const byBoard = new Map<string, Row[]>();
  for (const row of rows) {
    const list = byBoard.get(row.board_id) ?? [];
    list.push(row);
    byBoard.set(row.board_id, list);
  }
  const picture = (row: Row) =>
    row.thumb_url ?? row.result?.url ?? row.image_url ?? row.photo_url ?? null;

  return [...byBoard.values()].flatMap((items) => {
    const [first] = items;
    if (!first) {
      return [];
    }
    return framesOf(items, picture).map((entry) => ({
      ...entry,
      boardId: first.board_id,
      boardTitle: first.board_title,
      updatedAt: new Date(first.board_updated_at).toISOString(),
    }));
  });
}
