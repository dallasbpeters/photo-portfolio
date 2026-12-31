import { createHash, timingSafeEqual } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { loadKit } from "./brandKitStore.js";
import type { getSql } from "./db.js";
import { clientKitOf } from "./publicGuide.js";
import { publicImagesAnswer } from "./publicImages.js";

/**
 * The images API: a collection's pictures, for other sites and apps to
 * show. Read only. Behind IMAGES_API_KEY (Doppler), sent in the
 * x-images-key header, or as ?key= where a tool can't send headers.
 * Any origin may call it: the key is the guard, not the origin.
 *
 *   GET /api/collections?images=collections     every collection, with counts
 *   GET /api/collections?images=<collectionId>  that collection's images
 *   GET /api/collections?images=kit:<kitId>     a brand kit's image library
 *   GET /api/collections?images=image:<imageId> one image, by its id
 *
 * Filters: kind=image|video, limit (1–500, default 100), offset.
 * A collection marked public answers without the key (publicImages.ts).
 * Here because the project is at Vercel's function limit.
 */

type Sql = ReturnType<typeof getSql>;

export const IMAGES_KEY_HEADER = "x-images-key";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KIT_PREFIX = "kit:";
const IMAGE_PREFIX = "image:";
const MAX_LIMIT = 500;
const DEFAULT_LIMIT = 100;

export interface ApiImage {
  alt: string | null;
  colors: string[];
  createdAt: string;
  description: string | null;
  height: number | null;
  id: string;
  kind: "image" | "video";
  title: string | null;
  url: string;
  width: number | null;
}

export interface ImageRow {
  ai_description: string | null;
  alt: string | null;
  colors: string[] | null;
  created_at: string | Date;
  height: number | string | null;
  id: string;
  kind: string;
  title: string | null;
  url: string;
  width: number | string | null;
}

const digest = (value: string) => createHash("sha256").update(value).digest();

const first = (value: unknown): string =>
  typeof (Array.isArray(value) ? value[0] : value) === "string"
    ? String(Array.isArray(value) ? value[0] : value).trim()
    : "";

/** Whether the request carries the images key. False when no key is set. */
export const hasImagesKey = (
  header: string | string[] | undefined,
  query: unknown
): boolean => {
  const expected = process.env.IMAGES_API_KEY?.trim();
  const given = first(header) || first(query);
  if (!(expected && given)) {
    return false;
  }
  return timingSafeEqual(digest(given), digest(expected));
};

export const isImagesApiRequest = (req: VercelRequest): boolean =>
  req.query.images !== undefined;

const size = (value: number | string | null): number | null => {
  const n = Number(value);
  return value !== null && Number.isFinite(n) && n > 0 ? n : null;
};

export const toApiImage = (row: ImageRow): ApiImage => ({
  alt: row.alt,
  colors: row.colors ?? [],
  createdAt: new Date(row.created_at).toISOString(),
  description: row.ai_description,
  height: size(row.height),
  id: row.id,
  kind: row.kind === "video" ? "video" : "image",
  title: row.title,
  url: row.url,
  width: size(row.width),
});

/** Every image in a collection, in its own order. */
export const collectionImages = async (
  sql: Sql,
  collectionId: string
): Promise<ApiImage[]> => {
  const rows = (await sql`
    SELECT id, url, kind, width, height, title, alt, colors, ai_description,
           created_at
    FROM collection_items WHERE collection_id = ${collectionId}
    ORDER BY sort_order, created_at
  `) as ImageRow[];
  return rows.map(toApiImage);
};

const whole = (value: unknown, fallback: number, max: number): number => {
  const n = Number(first(value));
  return Number.isInteger(n) && n >= 0 ? Math.min(n, max) : fallback;
};

/** Which collection the request names: by its id, or by a kit's library. */
const collectionIdOf = async (
  sql: Sql,
  which: string
): Promise<string | null> => {
  if (which.startsWith(KIT_PREFIX)) {
    const kitId = which.slice(KIT_PREFIX.length);
    if (!UUID.test(kitId)) {
      return null;
    }
    const kit = await loadKit(sql, kitId);
    return kit ? clientKitOf(kit).doc.libraryCollectionId : null;
  }
  return UUID.test(which) ? which : null;
};

const listCollections = async (sql: Sql) =>
  (
    (await sql`
      SELECT c.id, c.name, c.description, c.updated_at,
             COUNT(i.id)::int AS image_count
      FROM collections c
      LEFT JOIN collection_items i ON i.collection_id = c.id
      GROUP BY c.id ORDER BY c.updated_at DESC
    `) as {
      description: string | null;
      id: string;
      image_count: number;
      name: string;
      updated_at: string | Date;
    }[]
  ).map((c) => ({
    description: c.description,
    id: c.id,
    imageCount: Number(c.image_count),
    name: c.name,
    updatedAt: new Date(c.updated_at).toISOString(),
  }));

/** One image by its id, with the collection it is in. */
const oneImage = async (
  sql: Sql,
  imageId: string
): Promise<{ body: unknown; status: number }> => {
  if (!UUID.test(imageId)) {
    return { body: { error: "No such image" }, status: 404 };
  }
  const [found] = (await sql`
    SELECT i.id, i.url, i.kind, i.width, i.height, i.title, i.alt, i.colors,
           i.ai_description, i.created_at,
           c.id AS collection_id, c.name AS collection_name
    FROM collection_items i JOIN collections c ON c.id = i.collection_id
    WHERE i.id = ${imageId}
  `) as (ImageRow & { collection_id: string; collection_name: string })[];
  if (!found) {
    return { body: { error: "No such image" }, status: 404 };
  }
  return {
    body: {
      collection: { id: found.collection_id, name: found.collection_name },
      image: toApiImage(found),
    },
    status: 200,
  };
};

/** The answer for one request, without the response object. */
export const imagesAnswer = async (
  sql: Sql,
  query: VercelRequest["query"]
): Promise<{ body: unknown; status: number }> => {
  const which = first(query.images);
  if (which === "collections") {
    return { body: { collections: await listCollections(sql) }, status: 200 };
  }
  if (which.startsWith(IMAGE_PREFIX)) {
    return oneImage(sql, which.slice(IMAGE_PREFIX.length));
  }
  const id = await collectionIdOf(sql, which);
  if (!id) {
    return { body: { error: "No such collection" }, status: 404 };
  }
  const [named] = (await sql`
    SELECT id, name FROM collections WHERE id = ${id}
  `) as { id: string; name: string }[];
  if (!named) {
    return { body: { error: "No such collection" }, status: 404 };
  }
  const kind = first(query.kind);
  const all = (await collectionImages(sql, id)).filter(
    (image) => !(kind === "image" || kind === "video") || image.kind === kind
  );
  const limit = whole(query.limit, DEFAULT_LIMIT, MAX_LIMIT) || DEFAULT_LIMIT;
  const offset = whole(query.offset, 0, Number.MAX_SAFE_INTEGER);
  return {
    body: {
      collection: named,
      images: all.slice(offset, offset + limit),
      total: all.length,
    },
    status: 200,
  };
};

/** Serves the images API, its own CORS included. */
export const imagesApiRequest = async (
  sql: Sql,
  req: VercelRequest,
  res: VercelResponse
) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", IMAGES_KEY_HEADER);
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    if (!hasImagesKey(req.headers[IMAGES_KEY_HEADER], req.query.key)) {
      const open = await publicImagesAnswer(sql, req.query);
      if (!open) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300");
      return res.status(open.status).json(open.body);
    }
    const answer = await imagesAnswer(sql, req.query);
    res.setHeader("Cache-Control", "private, max-age=60");
    return res.status(answer.status).json(answer.body);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Could not read the images" });
  }
};
