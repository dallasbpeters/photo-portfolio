import type { VercelRequest, VercelResponse } from "@vercel/node";
import { count, desc, eq } from "drizzle-orm";
import { cleanChange, isEmptyChange } from "../../config/assetLibrary.js";
import {
  addComment,
  deleteComment,
  listComments,
  openCommentCounts,
  resolveComment,
} from "../_lib/assetComments.js";
import {
  AssetError,
  deleteAssets,
  deleteView,
  listAssets,
  listVersions,
  listViews,
  saveView,
  setVersion,
  updateAssets,
} from "../_lib/assetLibrary.js";
import {
  isCron,
  isSkillRequest,
  runDueAgents,
  skillsRequest,
} from "../_lib/assetSkills.js";
import { getBearerUser, getSessionUser } from "../_lib/auth.js";
import { clientBrandRequest } from "../_lib/clientBrands.js";
import { isPortalRequest, portalRequest } from "../_lib/clientPortal.js";
import { replaceCollectionImage } from "../_lib/collectionImageLink.js";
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
import {
  imagesAirtableAction,
  isImagesAirtableAction,
} from "../_lib/imagesAirtable.js";
import { imagesApiRequest, isImagesApiRequest } from "../_lib/imagesApi.js";
import { getDb, schema } from "../_lib/orm.js";
import { parseJsonBody } from "../_lib/parseBody.js";
import { withRequestIdentity } from "../_lib/requestIdentity.js";
import { passOf } from "../_lib/reviewAccess.js";
import { feedbackRequest, isFeedbackRequest } from "../_lib/webFeedback.js";
import {
  feedbackAdminRequest,
  isFeedbackAdminRequest,
} from "../_lib/webFeedbackAdmin.js";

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
 *   GET  ?assets=1 | versions&url= | views | comments&url= | openComments,
 *        and POST { action: "assets.*" } → the asset library
 *        (_lib/assetLibrary.ts, _lib/assetComments.ts)
 *   GET  ?portal=1 | portal=comments&url=, POST { action: "portal.*" }
 *        → a signed-in client's portal (_lib/clientPortal.ts)
 *   GET  ?skills=1, POST { action: "skills.*" | "agents.*" } → skills and
 *        agents; GET ?cron=agents → the due agents (_lib/assetSkills.ts)
 *   GET  ?images=collections | <collectionId> | kit:<kitId> → the images
 *        API for other sites, behind IMAGES_API_KEY (_lib/imagesApi.ts)
 *   POST { action: "images.airtable*" } → a collection's images sent to
 *        an Airtable table (_lib/imagesAirtable.ts)
 *   ?feedback=<op>&key=  → the feedback widget on clients' websites
 *        (_lib/webFeedback.ts); ?feedback=admin → its projects and inbox
 *        (_lib/webFeedbackAdmin.ts)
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

async function handleAssets(
  req: VercelRequest,
  res: VercelResponse,
  user: { email: string; userId: string }
) {
  const { userId } = user;
  const sql = getSql();
  if (req.method === "GET") {
    const which = req.query.assets;
    if (which === "comments") {
      return res.status(200).json(await listComments(sql, req.query.url));
    }
    if (which === "openComments") {
      return res.status(200).json(await openCommentCounts(sql));
    }
    if (which === "views") {
      return res.status(200).json(await listViews(sql));
    }
    if (which === "versions" && typeof req.query.url === "string") {
      return res.status(200).json(await listVersions(sql, req.query.url));
    }
    return res.status(200).json(await listAssets(sql));
  }
  const body = parseJsonBody(req.body) as Record<string, unknown>;
  switch (body.action) {
    case "assets.update": {
      const change = cleanChange(body.change);
      if (isEmptyChange(change)) {
        return res.status(400).json({ error: "Nothing to change" });
      }
      const updated = await updateAssets(sql, userId, body.urls, change);
      return res.status(200).json({ updated });
    }
    case "assets.version":
      return res.status(200).json(await setVersion(sql, userId, body));
    case "assets.delete":
      return res
        .status(200)
        .json({ deleted: await deleteAssets(sql, body.urls) });
    case "assets.saveView":
      return res.status(201).json(await saveView(sql, userId, body));
    case "assets.deleteView":
      await deleteView(sql, body.id);
      return res.status(204).end();
    case "assets.comment":
      return res.status(201).json(await addComment(sql, user, body));
    case "assets.resolveComment":
      await resolveComment(sql, body.id, body.resolved);
      return res.status(204).end();
    case "assets.deleteComment":
      await deleteComment(sql, body.id);
      return res.status(204).end();
    default:
      return res.status(400).json({ error: "Unknown library action" });
  }
}

const isAssetRequest = (req: VercelRequest): boolean => {
  if (req.method === "GET") {
    return req.query.assets !== undefined;
  }
  const { action } = parseJsonBody(req.body);
  return typeof action === "string" && action.startsWith("assets.");
};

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

// Long enough for an agent doing a task with the app's tools (agentTask.ts).
export const config = { maxDuration: 300 };

/*
 * Wrapped so describing images can reach Claude with this request's Vercel
 * identity (OIDC). Without it every describe call failed with "No Vercel
 * identity token in scope". See withRequestIdentity.
 */
export default function handler(req: VercelRequest, res: VercelResponse) {
  return withRequestIdentity(req.headers, () => serve(req, res));
}

async function serve(req: VercelRequest, res: VercelResponse) {
  // The feedback widget, from clients' own websites: its CORS is per project.
  if (isFeedbackRequest(req)) {
    return await feedbackRequest(req, res);
  }
  // The images API, for other sites and apps: any origin, behind its key.
  if (isImagesApiRequest(req)) {
    return await imagesApiRequest(getSql(), req, res);
  }
  if (handleCors(req, res)) {
    return;
  }
  if (isFeedbackAdminRequest(req)) {
    return await feedbackAdminRequest(req, res);
  }
  if (req.query.gallery !== undefined) {
    return await serveGallery(req, res);
  }
  // The daily cron (vercel.json): the agents that are due.
  if (req.method === "GET" && req.query.cron === "agents") {
    if (!isCron(req.headers.authorization)) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const answer = await runDueAgents(getSql());
    return res.status(answer.status).json(answer.body);
  }
  // A client (a member) reaches only their portal; everything else is the admin's.
  const session = getSessionUser(req.headers.authorization);
  // A shared brand is the one part the admin may open too, to see what its
  // clients see.
  const brand =
    session && isPortalRequest(req)
      ? await clientBrandRequest(getSql(), session, req)
      : null;
  if (brand) {
    res.setHeader("Cache-Control", "private, no-store");
    return brand.status === 204
      ? res.status(204).end()
      : res.status(brand.status).json(brand.body);
  }
  if (session?.role === "member" && isPortalRequest(req)) {
    const answer = await portalRequest(getSql(), session, req);
    return answer.status === 204
      ? res.status(204).end()
      : res.status(answer.status).json(answer.body);
  }
  return await serveAdmin(req, res);
}

async function serveAdmin(req: VercelRequest, res: VercelResponse) {
  const user = getBearerUser(req.headers.authorization);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    if (isSkillRequest(req)) {
      const answer = await skillsRequest(getSql(), user.userId, req);
      return res.status(answer.status).json(answer.body);
    }
    if (isAssetRequest(req)) {
      return await handleAssets(req, res, user);
    }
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
    // A canvas edit of a placed collection picture (_lib/collectionImageLink.ts).
    if (req.method === "POST" && body.action === "replaceImage") {
      return res
        .status(200)
        .json(
          await replaceCollectionImage(getSql(), body.from, body.to, body, true)
        );
    }
    if (req.method === "POST" && isImagesAirtableAction(body)) {
      const answer = await imagesAirtableAction(getSql(), body);
      return res.status(answer.status).json(answer.body);
    }
    if (req.method === "POST") {
      return await handlePost(user.userId, body, res);
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    if (e instanceof AssetError) {
      return res.status(e.status).json({ error: e.message });
    }
    console.error(e);
    return res.status(500).json({ error: "Could not read the collections" });
  }
}
