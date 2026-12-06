import type { VercelRequest } from "@vercel/node";
import { isAssetStatus } from "../../config/assetLibrary.js";
import {
  CHANGES_TAG,
  CLIENT_UPLOAD_PREFIX,
  type CollectionClient,
  type PortalAsset,
  type PortalCollection,
} from "../../config/clientPortal.js";
import { addComment, listComments, resolveComment } from "./assetComments.js";
import { AssetError, type Sql, updateAssets } from "./assetLibrary.js";
import { inviteClient } from "./clientAuth.js";
import { parseJsonBody } from "./parseBody.js";

/**
 * The client portal (db/patches/065_collection_members.sql).
 *
 * The admin shares a collection with a client's address; the client signs
 * in with their email (clientAuth.ts) as a member (like a shared board) and sees
 * only the collections shared with them. On each asset they comment, approve
 * it, or ask for changes; where the share allows, they add their own files.
 *
 * Served from api/collections (the project is at Vercel's function limit):
 *   admin   /api/collections/<id>?part=clients   GET, POST, DELETE ?userId=
 *   client  /api/collections?portal=1 | portal=comments&url=
 *           POST { action: "portal.comment" | "portal.resolve" |
 *                  "portal.decide" | "portal.add" }
 */

interface User {
  email: string;
  userId: string;
}

export interface Answer {
  body: unknown;
  status: number;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Our own blob store: a client may only add files it uploaded there. */
const BLOB_HOST = /\.public\.blob\.vercel-storage\.com$/;

/** Postgres's "relation does not exist": the patch has not been run here. */
const isMissingTable = (err: unknown): boolean =>
  (err as { code?: string } | null)?.code === "42P01";

const listClients = async (
  sql: Sql,
  collectionId: string
): Promise<CollectionClient[]> =>
  (
    (await sql`
      SELECT u.id AS user_id, u.email, m.can_upload
      FROM collection_members m
      JOIN users u ON u.id = m.user_id
      WHERE m.collection_id = ${collectionId}
      ORDER BY u.email
    `) as { can_upload: boolean; email: string; user_id: string }[]
  ).map((r) => ({
    canUpload: r.can_upload,
    email: r.email,
    userId: r.user_id,
  }));

/** Shares the collection with an address, making the member if they are new. */
const addClient = async (
  sql: Sql,
  collectionId: string,
  body: Record<string, unknown>,
  origin: string
): Promise<Answer> => {
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!EMAIL.test(email)) {
    return { body: { error: "Enter an email address" }, status: 400 };
  }
  const canUpload = body.canUpload === true;
  // A new address becomes a member with no password; an existing one keeps
  // its role, so sharing never promotes or demotes anyone.
  const [user] = (await sql`
    INSERT INTO users (email, role)
    VALUES (${email}, 'member')
    ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
    RETURNING id, role
  `) as { id: string; role: string }[];
  if (!user) {
    return { body: { error: "Could not add that person" }, status: 500 };
  }
  if (user.role === "admin") {
    return {
      body: { error: "That's an admin: they see every collection already" },
      status: 400,
    };
  }
  const had = (await sql`
    SELECT 1 FROM collection_members
    WHERE collection_id = ${collectionId} AND user_id = ${user.id}
  `) as unknown[];
  await sql`
    INSERT INTO collection_members (collection_id, user_id, can_upload)
    VALUES (${collectionId}, ${user.id}, ${canUpload})
    ON CONFLICT (collection_id, user_id)
    DO UPDATE SET can_upload = EXCLUDED.can_upload
  `;
  // Newly shared: they are told by email, with a link that signs them in
  // (their account is made here if they have none, clientAuth.ts). A change
  // of upload rights is not.
  const emailed =
    had.length > 0
      ? undefined
      : await inviteClient(origin, email, { canUpload, collectionId });
  return {
    body: {
      clients: await listClients(sql, collectionId),
      ...(emailed ? { emailed } : {}),
    },
    status: 200,
  };
};

/** The collection's clients, for the admin. */
export const collectionClientsRequest = async (
  sql: Sql,
  collectionId: string,
  req: VercelRequest,
  origin: string
): Promise<Answer> => {
  try {
    if (req.method === "GET") {
      return {
        body: { clients: await listClients(sql, collectionId) },
        status: 200,
      };
    }
    if (req.method === "POST") {
      return await addClient(
        sql,
        collectionId,
        parseJsonBody(req.body),
        origin
      );
    }
    if (req.method === "DELETE") {
      const userId =
        typeof req.query.userId === "string" ? req.query.userId : "";
      if (!UUID.test(userId)) {
        return { body: { error: "Who should lose access?" }, status: 400 };
      }
      await sql`
        DELETE FROM collection_members
        WHERE collection_id = ${collectionId} AND user_id = ${userId}
      `;
      return {
        body: { clients: await listClients(sql, collectionId) },
        status: 200,
      };
    }
    return { body: { error: "Method not allowed" }, status: 405 };
  } catch (err) {
    if (isMissingTable(err)) {
      return {
        body: { error: "Client sharing needs this site's database migrated" },
        status: 503,
      };
    }
    throw err;
  }
};

interface AssetRow {
  collection_id: string;
  height: number | null;
  id: string;
  kind: string;
  open: number;
  status: string | null;
  title: string | null;
  url: string;
  width: number | null;
}

/** Every collection shared with the client, with its assets. */
const listPortal = async (
  sql: Sql,
  userId: string
): Promise<PortalCollection[]> => {
  const collections = (await sql`
    SELECT c.id, c.name, c.description, m.can_upload
    FROM collection_members m
    JOIN collections c ON c.id = m.collection_id
    WHERE m.user_id = ${userId}
    ORDER BY c.updated_at DESC
  `) as {
    can_upload: boolean;
    description: string | null;
    id: string;
    name: string;
  }[];
  const assets = (await sql`
    SELECT i.id, i.collection_id, i.url, i.title, i.kind, i.width, i.height,
           a.status,
           (SELECT count(*) FROM asset_comments ac
            WHERE ac.url = i.url AND ac.parent_id IS NULL
              AND NOT ac.resolved)::int AS open
    FROM collection_items i
    JOIN collection_members m ON m.collection_id = i.collection_id
    LEFT JOIN asset_meta a ON a.url = i.url
    WHERE m.user_id = ${userId}
    ORDER BY i.sort_order, i.created_at
  `) as AssetRow[];
  const toAsset = (row: AssetRow): PortalAsset => ({
    height: row.height,
    id: row.id,
    kind: row.kind === "video" ? "video" : "image",
    openComments: row.open,
    status: isAssetStatus(row.status) ? row.status : "draft",
    title: row.title,
    url: row.url,
    width: row.width,
  });
  return collections.map((c) => ({
    assets: assets.filter((a) => a.collection_id === c.id).map(toAsset),
    canUpload: c.can_upload,
    description: c.description,
    id: c.id,
    name: c.name,
  }));
};

/** Whether the file is in a collection shared with this client. */
const sees = async (sql: Sql, userId: string, url: unknown) => {
  if (typeof url !== "string" || !url) {
    return false;
  }
  const rows = (await sql`
    SELECT 1 FROM collection_items i
    JOIN collection_members m ON m.collection_id = i.collection_id
    WHERE m.user_id = ${userId} AND i.url = ${url}
    LIMIT 1
  `) as unknown[];
  return rows.length > 0;
};

/** The file a comment is on, so a reply or a resolve can be checked. */
const urlOfComment = async (sql: Sql, id: unknown): Promise<string | null> => {
  if (typeof id !== "string" || !UUID.test(id)) {
    return null;
  }
  const [row] = (await sql`
    SELECT url FROM asset_comments WHERE id = ${id}::uuid
  `) as { url: string }[];
  return row?.url ?? null;
};

const NOT_YOURS: Answer = {
  body: { error: "That file isn't shared with you" },
  status: 403,
};

/** Approve, or ask for changes with a note left as a comment. */
const decide = async (
  sql: Sql,
  user: User,
  body: Record<string, unknown>
): Promise<Answer> => {
  if (!(await sees(sql, user.userId, body.url))) {
    return NOT_YOURS;
  }
  const url = body.url as string;
  if (body.decision === "approve") {
    await updateAssets(sql, user.userId, [url], {
      removeTags: [CHANGES_TAG],
      status: "approved",
    });
    return { body: { status: "approved" }, status: 200 };
  }
  if (body.decision !== "changes") {
    return { body: { error: "Approve, or ask for changes" }, status: 400 };
  }
  if (typeof body.note !== "string" || body.note.trim() === "") {
    return { body: { error: "Say what should change" }, status: 400 };
  }
  const note = body.note.trim();
  await updateAssets(sql, user.userId, [url], {
    addTags: [CHANGES_TAG],
    status: "draft",
  });
  const comment = await addComment(sql, user, {
    body: `Changes requested: ${note}`,
    url,
  });
  return { body: { comment, status: "draft" }, status: 200 };
};

/** A file the client uploaded, added to a collection they may add to. */
const addUpload = async (
  sql: Sql,
  user: User,
  body: Record<string, unknown>
): Promise<Answer> => {
  const collectionId =
    typeof body.collectionId === "string" ? body.collectionId : "";
  const url = typeof body.url === "string" ? body.url : "";
  if (!(UUID.test(collectionId) && URL.canParse(url))) {
    return { body: { error: "Which file, and where?" }, status: 400 };
  }
  const address = new URL(url);
  const ours =
    address.protocol === "https:" &&
    BLOB_HOST.test(address.hostname) &&
    address.pathname.startsWith(`/${CLIENT_UPLOAD_PREFIX}/`);
  if (!ours) {
    return { body: { error: "Upload the file here first" }, status: 400 };
  }
  const [share] = (await sql`
    SELECT can_upload FROM collection_members
    WHERE collection_id = ${collectionId} AND user_id = ${user.userId}
  `) as { can_upload: boolean }[];
  if (!share?.can_upload) {
    return { body: { error: "You can't add files here" }, status: 403 };
  }
  const kind = body.kind === "video" ? "video" : "image";
  const size = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : null;
  const title =
    typeof body.title === "string" ? body.title.trim().slice(0, 200) : null;
  await sql`
    INSERT INTO collection_items
      (collection_id, url, kind, width, height, title, sort_order)
    VALUES (
      ${collectionId}, ${url}, ${kind}, ${size(body.width)}, ${size(body.height)},
      ${title || null},
      (SELECT COALESCE(max(sort_order), 0) + 1 FROM collection_items
       WHERE collection_id = ${collectionId})
    )
  `;
  await sql`UPDATE collections SET updated_at = now() WHERE id = ${collectionId}`;
  // New from the client: it waits for the studio's review.
  await updateAssets(sql, user.userId, [url], { status: "review" });
  return {
    body: { collections: await listPortal(sql, user.userId) },
    status: 201,
  };
};

const portalPost = async (
  sql: Sql,
  user: User,
  body: Record<string, unknown>
): Promise<Answer> => {
  switch (body.action) {
    case "portal.comment": {
      const url = body.parentId
        ? await urlOfComment(sql, body.parentId)
        : body.url;
      if (!(await sees(sql, user.userId, url))) {
        return NOT_YOURS;
      }
      return { body: await addComment(sql, user, body), status: 201 };
    }
    case "portal.resolve": {
      if (!(await sees(sql, user.userId, await urlOfComment(sql, body.id)))) {
        return NOT_YOURS;
      }
      await resolveComment(sql, body.id, body.resolved);
      return { body: null, status: 204 };
    }
    case "portal.decide":
      return await decide(sql, user, body);
    case "portal.add":
      return await addUpload(sql, user, body);
    default:
      return { body: { error: "Unknown portal action" }, status: 400 };
  }
};

/** Whether a request is the client portal's. */
export const isPortalRequest = (req: VercelRequest): boolean => {
  if (req.method === "GET") {
    return req.query.portal !== undefined;
  }
  const { action } = parseJsonBody(req.body);
  return typeof action === "string" && action.startsWith("portal.");
};

/** A signed-in client's portal request. */
export const portalRequest = async (
  sql: Sql,
  user: User,
  req: VercelRequest
): Promise<Answer> => {
  try {
    if (req.method === "GET") {
      if (req.query.portal === "comments") {
        return (await sees(sql, user.userId, req.query.url))
          ? { body: await listComments(sql, req.query.url), status: 200 }
          : NOT_YOURS;
      }
      return { body: await listPortal(sql, user.userId), status: 200 };
    }
    if (req.method === "POST") {
      return await portalPost(sql, user, parseJsonBody(req.body));
    }
    return { body: { error: "Method not allowed" }, status: 405 };
  } catch (err) {
    if (isMissingTable(err)) {
      return { body: [], status: 200 };
    }
    if (err instanceof AssetError) {
      return { body: { error: err.message }, status: err.status };
    }
    throw err;
  }
};
