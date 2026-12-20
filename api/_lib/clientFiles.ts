import { CLIENT_UPLOAD_PREFIX } from "../../config/clientPortal.js";
import { type Sql, updateAssets } from "./assetLibrary.js";

/** A client's own files: what counts as one, and putting one in a collection. */

/** Our own blob store: a client may only use files it uploaded there. */
const BLOB_HOST = /\.public\.blob\.vercel-storage\.com$/;
const MAX_TITLE = 200;

/** Whether this is a file a client uploaded here, not an address they typed. */
export const isClientUpload = (url: string): boolean => {
  if (!URL.canParse(url)) {
    return false;
  }
  const address = new URL(url);
  return (
    address.protocol === "https:" &&
    BLOB_HOST.test(address.hostname) &&
    address.pathname.startsWith(`/${CLIENT_UPLOAD_PREFIX}/`)
  );
};

const sizeOf = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : null;

/**
 * Adds a client's file to the end of a collection, waiting for the studio's
 * review. The caller has checked that they may add to it.
 */
export const addClientFile = async (
  sql: Sql,
  userId: string,
  collectionId: string,
  file: {
    height?: unknown;
    kind?: unknown;
    title?: unknown;
    url: string;
    width?: unknown;
  }
): Promise<void> => {
  const kind = file.kind === "video" ? "video" : "image";
  const title =
    typeof file.title === "string"
      ? file.title.trim().slice(0, MAX_TITLE)
      : null;
  await sql`
    INSERT INTO collection_items
      (collection_id, url, kind, width, height, title, sort_order)
    VALUES (
      ${collectionId}, ${file.url}, ${kind}, ${sizeOf(file.width)},
      ${sizeOf(file.height)}, ${title || null},
      (SELECT COALESCE(max(sort_order), 0) + 1 FROM collection_items
       WHERE collection_id = ${collectionId})
    )
  `;
  await sql`UPDATE collections SET updated_at = now() WHERE id = ${collectionId}`;
  await updateAssets(sql, userId, [file.url], { status: "review" });
};
