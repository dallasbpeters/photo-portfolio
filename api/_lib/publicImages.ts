import type { getSql } from "./db.js";
import { imagesAnswer } from "./imagesApi.js";

/**
 * Collections the images API serves without the key (patch 087), for a
 * public page that fetches from the browser, where a key would be visible
 * to every visitor.
 *
 *   GET  /api/collections?images=<collectionId>   when it is public
 *   GET  /api/collections?images=image:<imageId>  when its collection is
 *   POST /api/collections/<id> { action: "images.public", public? }
 *        owner: sets it when `public` is a boolean; answers { public }
 *
 * Every other images request (the list of collections, a kit's library)
 * still needs the key. A missing table counts as nothing public.
 */

type Sql = ReturnType<typeof getSql>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IMAGE_PREFIX = "image:";

export const PUBLIC_IMAGES_ACTION = "images.public";

const first = (value: unknown): string => {
  const v = Array.isArray(value) ? value[0] : value;
  return typeof v === "string" ? v.trim() : "";
};

/** Which collection a request names, by its own id or one of its images. */
const collectionOfRequest = async (
  sql: Sql,
  which: string
): Promise<string | null> => {
  if (which.startsWith(IMAGE_PREFIX)) {
    const imageId = which.slice(IMAGE_PREFIX.length);
    if (!UUID.test(imageId)) {
      return null;
    }
    const [found] = (await sql`
      SELECT collection_id FROM collection_items WHERE id = ${imageId}
    `) as { collection_id: string }[];
    return found?.collection_id ?? null;
  }
  return UUID.test(which) ? which : null;
};

export const isPublicCollection = async (
  sql: Sql,
  collectionId: string
): Promise<boolean> => {
  try {
    const rows = (await sql`
      SELECT 1 FROM public_image_collections
      WHERE collection_id = ${collectionId}
    `) as unknown[];
    return rows.length > 0;
  } catch {
    return false;
  }
};

/** The answer for a request with no key, or null when it needs one. */
export const publicImagesAnswer = async (
  sql: Sql,
  query: Record<string, unknown>
): Promise<{ body: unknown; status: number } | null> => {
  const which = first(query.images);
  const id = await collectionOfRequest(sql, which);
  if (!(id && (await isPublicCollection(sql, id)))) {
    return null;
  }
  return imagesAnswer(sql, { ...query, images: which });
};

/** The owner's switch: sets it when asked, then says what it is. */
export const publicImagesAction = async (
  sql: Sql,
  collectionId: string,
  body: Record<string, unknown>
): Promise<{ body: unknown; status: number }> => {
  if (!UUID.test(collectionId)) {
    return { body: { error: "No such collection" }, status: 404 };
  }
  if (body.public === true) {
    await sql`
      INSERT INTO public_image_collections (collection_id)
      SELECT id FROM collections WHERE id = ${collectionId}
      ON CONFLICT (collection_id) DO NOTHING
    `;
  } else if (body.public === false) {
    await sql`
      DELETE FROM public_image_collections
      WHERE collection_id = ${collectionId}
    `;
  }
  return {
    body: { public: await isPublicCollection(sql, collectionId) },
    status: 200,
  };
};
