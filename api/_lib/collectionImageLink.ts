import { eq, inArray, sql as raw } from "drizzle-orm";
import type { getSql } from "./db.js";
import { parsePublicHttpUrl } from "./httpUrl.js";
import { getDb, schema } from "./orm.js";
import { replaceLogoUrl } from "./replaceLogoUrl.js";

type Sql = ReturnType<typeof getSql>;

/**
 * A collection picture edited: the new file put wherever the old one was.
 *
 * A collection picture is placed by its address, the way a kit logo is: a
 * canvas layer, a page, a kit. So an edit reaches every copy by putting the
 * new address in place of the old one (replaceLogoUrl.ts). Addresses are our
 * own blob files with a random suffix, so the swap is exact. The old file is
 * kept: an earlier version of a board can still show it.
 */

const sizeOf = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : null;

export interface ReplacedImage {
  /** Collection items that held the old picture. */
  linked: number;
  /** Every other place that held it, by where (replaceLogoUrl). */
  replaced: Record<string, number>;
}

/**
 * Puts `rawTo` in place of `rawFrom`. With `onlyLinked`, nothing changes
 * unless a collection holds the old picture: a canvas edit of a picture from
 * nowhere stays a version on its own layer.
 */
export async function replaceCollectionImage(
  sql: Sql,
  rawFrom: unknown,
  rawTo: unknown,
  size: { height?: unknown; width?: unknown },
  onlyLinked: boolean
): Promise<ReplacedImage> {
  const from =
    typeof rawFrom === "string" ? parsePublicHttpUrl(rawFrom.trim()) : null;
  const to =
    typeof rawTo === "string" ? parsePublicHttpUrl(rawTo.trim()) : null;
  if (!(from && to) || from === to) {
    return { linked: 0, replaced: {} };
  }
  const db = getDb();
  const items = await db
    .update(schema.collectionItems)
    .set({
      aiDescription: null,
      colors: null,
      height: sizeOf(size.height),
      url: to,
      width: sizeOf(size.width),
    })
    .where(eq(schema.collectionItems.url, from))
    .returning({ collectionId: schema.collectionItems.collectionId });
  if (items.length === 0 && onlyLinked) {
    return { linked: 0, replaced: {} };
  }
  const collections = [...new Set(items.map((i) => i.collectionId))];
  if (collections.length > 0) {
    await db
      .update(schema.collections)
      .set({ updatedAt: raw`NOW()` })
      .where(inArray(schema.collections.id, collections));
  }
  return {
    linked: items.length,
    replaced: await replaceLogoUrl(sql, from, to),
  };
}
