import type { getSql } from "./db.js";

type Sql = ReturnType<typeof getSql>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Who may make a picture from a brand in the design editor (Generate). It
 * spends the studio's image credits, so not every client: the studio, and a
 * client the brand is shared with who may edit one of its designs (an editor
 * on a board the brand's decks are drawn on). Viewers only look.
 */
export const mayGenerate = async (
  sql: Sql,
  user: { role: string; userId: string } | null,
  kitId: unknown
): Promise<boolean> => {
  if (!user) {
    return false;
  }
  if (user.role === "admin") {
    return true;
  }
  if (!(typeof kitId === "string" && UUID.test(kitId))) {
    return false;
  }
  const rows = (await sql`
    SELECT 1
    FROM brand_kits k
    JOIN brand_members m
      ON m.user_id = ${user.userId}
     AND (m.kit_id = k.id OR m.kit_id = k.parent_id)
    JOIN brand_decks d ON d.kit_id = k.id
    JOIN board_members b
      ON b.board_id = d.board_id
     AND b.user_id = ${user.userId}
     AND b.role = 'editor'
    WHERE k.id = ${kitId}
    LIMIT 1
  `) as unknown[];
  return rows.length > 0;
};
