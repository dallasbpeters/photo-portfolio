import type { VercelRequest, VercelResponse } from "@vercel/node";
import { count, desc, eq } from "drizzle-orm";
import { getBearerUser } from "../_lib/auth.js";
import {
  collectionSelection,
  MAX_COLLECTION_DESCRIPTION,
  MAX_COLLECTION_NAME,
  rowToCollectionDto,
} from "../_lib/collections.js";
import { handleCors } from "../_lib/cors.js";
import { getSql } from "../_lib/db.js";
import { galleryRequest } from "../_lib/galleries.js";
import { sanitizeText } from "../_lib/httpUrl.js";
import { describePending, pendingCount } from "../_lib/imageDescribe.js";
import { searchImages } from "../_lib/imageSearch.js";
import { getDb, schema } from "../_lib/orm.js";
import { parseJsonBody } from "../_lib/parseBody.js";
import { withRequestIdentity } from "../_lib/requestIdentity.js";
import { passOf } from "../_lib/reviewAccess.js";

/**
 * The collections, and making one.
 *
 * Admin-only throughout. A collection is a working library, like the elements
 * list and unlike the gallery — nothing in it is published by being in it, so
 * there is no anonymous read to serve.
 *
 * Also, here because the project is at Vercel's function limit:
 *   GET  ?search=warm amber poster → images from the library and every
 *        collection, by color and mood (_lib/imageSearch.ts)
 *   POST { action: "describe" }    → the next few undescribed images
 *        described; { described, left } (_lib/imageDescribe.ts)
 *   GET/POST ?gallery=<token>      → a client gallery, public: no sign-in,
 *        the token is the key (_lib/galleries.ts)
 */

/** A client's gallery link: answered before the sign-in check. */
async function serveGallery(req: VercelRequest, res: VercelResponse) {
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Cache-Control", "no-store");
  try {
    const answer = await galleryRequest(getSql(), {
      body: parseJsonBody(req.body) as Record<string, unknown>,
      method: req.method,
      owner: Boolean(getBearerUser(req.headers.authorization)),
      pass: passOf(req),
      token: req.query.gallery,
    });
    return res.status(answer.status).json(answer.body);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Could not open the gallery" });
  }
}

async function handleGet(res: VercelResponse) {
  const rows = await getDb()
    .select({
      ...collectionSelection,
      item_count: count(schema.collectionItems.id),
    })
    .from(schema.collections)
    // LEFT, so a collection with nothing in it still appears with a count of
    // zero. An inner join would drop exactly the empty ones somebody is most
    // likely to be looking for.
    .leftJoin(
      schema.collectionItems,
      eq(schema.collectionItems.collectionId, schema.collections.id)
    )
    .groupBy(schema.collections.id)
    .orderBy(desc(schema.collections.updatedAt));
  // Counted rather than fetched: the list draws a card per collection with a
  // number on it, and pulling every item of every collection to arrive at that
  // number is the whole library on every page load.
  return res.status(200).json(rows.map((row) => rowToCollectionDto(row)));
}

async function handlePost(
  userId: string,
  body: Record<string, unknown>,
  res: VercelResponse
) {
  const name = sanitizeText(
    typeof body.name === "string" ? body.name : ""
  ).slice(0, MAX_COLLECTION_NAME);
  if (!name) {
    return res.status(400).json({ error: "A collection needs a name" });
  }
  const description =
    typeof body.description === "string"
      ? sanitizeText(body.description).slice(0, MAX_COLLECTION_DESCRIPTION) ||
        null
      : null;

  const rows = await getDb()
    .insert(schema.collections)
    .values({ createdBy: userId, description, name })
    .returning(collectionSelection);
  const [created] = rows;
  if (!created) {
    return res.status(500).json({ error: "The collection was not created" });
  }
  return res.status(201).json(rowToCollectionDto(created, []));
}

export const config = { maxDuration: 60 };

/*
 * Wrapped so describing images can reach Claude with this request's Vercel
 * identity (OIDC). Without it every describe call failed with "No Vercel
 * identity token in scope". See withRequestIdentity.
 */
export default function handler(req: VercelRequest, res: VercelResponse) {
  return withRequestIdentity(req.headers, () => serve(req, res));
}

async function serve(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) {
    return;
  }
  if (req.query.gallery !== undefined) {
    return await serveGallery(req, res);
  }
  const user = getBearerUser(req.headers.authorization);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    if (req.method === "GET" && req.query.pending !== undefined) {
      return res.status(200).json({ left: await pendingCount() });
    }
    if (req.method === "GET" && typeof req.query.search === "string") {
      return res
        .status(200)
        .json(await searchImages(req.query.search.slice(0, 200)));
    }
    if (req.method === "GET") {
      return await handleGet(res);
    }
    const body = parseJsonBody(req.body) as Record<string, unknown>;
    if (req.method === "POST" && body.action === "describe") {
      return res.status(200).json(await describePending());
    }
    if (req.method === "POST") {
      return await handlePost(user.userId, body, res);
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Could not read the collections" });
  }
}
