import { and, desc, eq } from "drizzle-orm";
import {
  cleanPostRequest,
  isZernioId,
  networkOf,
  type PinBoard,
  type SocialAccount,
  type SocialAccounts,
  type SocialPost,
  type SocialPostItem,
  type SocialPostStatus,
} from "../../config/socialPost.js";
import type { getDb } from "./orm.js";
import { schema } from "./orm.js";

/**
 * Posting to the owner's social accounts through Zernio (patch 059),
 * served through an existing endpoint so the project stays under Vercel's
 * function limit:
 *
 *   POST /api/boards/<id>/export {action:"socialAccounts"}   linked accounts
 *   POST /api/boards/<id>/export {action:"socialBoards", accountId}  pin boards
 *   POST /api/boards/<id>/export {action:"socialPost", ...}  post or schedule
 *   POST /api/boards/<id>/export {action:"socialPosts"}      this board's posts
 *   POST /api/boards/<id>/export {action:"socialCancel", id} cancel a scheduled one
 *
 * The pictures are drawn in the editor and uploaded to the public store
 * first: Zernio fetches them from there. Zernio keeps the schedule, so a
 * scheduled post goes out without a timer here.
 */

type Db = ReturnType<typeof getDb>;
type Fetch = typeof fetch;
type Row = typeof schema.socialPosts.$inferSelect;
type Json = Record<string, unknown>;

const API = "https://zernio.com/api/v1";
/** Posts listed for a board, newest first. */
const LIST_LIMIT = 30;
/** Posts whose status is read again from Zernio on one listing. */
const REFRESH_LIMIT = 8;

export const zernioKey = (): string => process.env.ZERNIO_API_KEY?.trim() ?? "";

const call = async (
  path: string,
  init: { body?: unknown; method: "DELETE" | "GET" | "POST" },
  doFetch: Fetch
): Promise<{ data: Json; ok: boolean; status: number }> => {
  const response = await doFetch(`${API}${path}`, {
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    headers: {
      Authorization: `Bearer ${zernioKey()}`,
      "Content-Type": "application/json",
    },
    method: init.method,
  });
  const data = (await response.json().catch(() => ({}))) as Json;
  return { data, ok: response.ok, status: response.status };
};

const list = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);

const str = (v: unknown): string | null =>
  typeof v === "string" && v !== "" ? v : null;

/** Zernio's reason for a refusal, wherever it put it. */
const reasonOf = (data: Json): string | null =>
  str(data.error) ?? str(data.message);

/** The connected accounts, in the networks this app posts to. */
export const linkedAccounts = async (
  doFetch: Fetch = fetch
): Promise<SocialAccounts> => {
  if (!zernioKey()) {
    return { accounts: [], configured: false };
  }
  const { data, ok } = await call("/accounts", { method: "GET" }, doFetch);
  if (!ok) {
    throw new Error(reasonOf(data) ?? "Zernio did not answer");
  }
  const accounts: SocialAccount[] = [];
  for (const raw of list(data.accounts)) {
    const network = networkOf(raw.platform);
    const id = str(raw._id);
    if (!(network && id) || raw.isActive === false) {
      continue;
    }
    accounts.push({
      id,
      name: str(raw.displayName) ?? str(raw.username) ?? network.label,
      network: network.id,
    });
  }
  return { accounts, configured: true };
};

/** The boards a Pinterest account can pin to. */
export const pinBoards = async (
  accountId: unknown,
  doFetch: Fetch = fetch
): Promise<PinBoard[]> => {
  if (!(zernioKey() && isZernioId(accountId))) {
    return [];
  }
  const { data, ok } = await call(
    `/accounts/${accountId}/pinterest-boards`,
    { method: "GET" },
    doFetch
  );
  if (!ok) {
    throw new Error(reasonOf(data) ?? "Couldn't read the Pinterest boards");
  }
  return list(data.boards).flatMap((b) => {
    const id = str(b.id);
    return id ? [{ id, name: str(b.name) ?? id }] : [];
  });
};

/** Zernio's post states, in the few this app shows. */
const STATUS: Record<string, SocialPostStatus> = {
  cancelled: "cancelled",
  failed: "error",
  partial: "error",
  published: "posted",
  scheduled: "scheduled",
};

/** What a post answer says happened: its status, id, link and reason. */
export const readOutcome = (
  data: Json
): {
  error: string | null;
  postUrl: string | null;
  providerId: string | null;
  status: SocialPostStatus;
} => {
  const post = (data.post ?? {}) as Json;
  const providerId = str(post._id);
  const entry = list(post.platforms)[0] ?? {};
  const status = STATUS[String(post.status)] ?? "pending";
  if (!data.post) {
    return {
      error: reasonOf(data) ?? "Zernio refused it",
      postUrl: null,
      providerId: null,
      status: "error",
    };
  }
  return {
    error:
      status === "error"
        ? (str(entry.errorMessage) ?? "The network refused it")
        : null,
    postUrl: str(entry.platformPostUrl),
    providerId,
    status,
  };
};

const shown = (row: Row): SocialPost => ({
  accountId: row.accountId,
  caption: row.caption,
  createdAt: row.createdAt.toISOString(),
  error: row.error,
  id: row.id,
  imageUrl: row.imageUrl,
  network: row.network,
  postUrl: row.postUrl,
  scheduledFor: row.scheduledFor?.toISOString() ?? null,
  sizeId: row.sizeId,
  status: row.status as SocialPostStatus,
});

/** The body Zernio takes for one picture to one account. */
export const zernioPost = (
  item: SocialPostItem,
  caption: string,
  scheduledFor: string | null
): Json => ({
  content: caption,
  mediaItems: [{ type: "image", url: item.imageUrl }],
  platforms: [
    {
      accountId: item.accountId,
      platform: item.network,
      ...(item.boardId && {
        platformSpecificData: { boardId: item.boardId },
      }),
    },
  ],
  ...(scheduledFor ? { scheduledFor } : { publishNow: true }),
});

/** Sends each picture to its account, now or at the time asked. */
export const sendPosts = async (
  db: Db,
  boardId: string,
  body: Json,
  doFetch: Fetch = fetch
): Promise<{ error: string; status: number } | { posts: SocialPost[] }> => {
  if (!zernioKey()) {
    return { error: "Posting is not set up: add ZERNIO_API_KEY.", status: 503 };
  }
  const request = cleanPostRequest(body);
  if ("error" in request) {
    return { error: request.error, status: 400 };
  }
  // Only accounts the owner really connected, on the network claimed.
  const { accounts } = await linkedAccounts(doFetch);
  const items = request.items.filter((item) =>
    accounts.some((a) => a.id === item.accountId && a.network === item.network)
  );
  if (items.length === 0) {
    return { error: "Those accounts aren't connected.", status: 400 };
  }
  const frameId = typeof body.frameId === "string" ? body.frameId : null;
  const posts = await Promise.all(
    items.map(async (item) => {
      const [row] = await db
        .insert(schema.socialPosts)
        .values({
          accountId: item.accountId,
          boardId,
          caption: request.caption,
          frameId,
          imageUrl: item.imageUrl,
          network: item.network,
          scheduledFor: request.scheduledFor
            ? new Date(request.scheduledFor)
            : null,
          sizeId: item.sizeId,
        })
        .returning();
      if (!row) {
        throw new Error("The post could not be saved");
      }
      const outcome = await call(
        "/posts",
        {
          body: zernioPost(item, request.caption, request.scheduledFor),
          method: "POST",
        },
        doFetch
      )
        .then(({ data }) => readOutcome(data))
        .catch((e: unknown) => ({
          error: e instanceof Error ? e.message : "Zernio did not answer",
          postUrl: null,
          providerId: null,
          status: "error" as const,
        }));
      const [saved] = await db
        .update(schema.socialPosts)
        .set({ ...outcome, updatedAt: new Date() })
        .where(eq(schema.socialPosts.id, row.id))
        .returning();
      return shown(saved ?? row);
    })
  );
  return { posts };
};

/** A post that may have changed at Zernio since it was last read. */
const unsettled = (row: Row, now: number): boolean =>
  Boolean(row.providerId) &&
  (row.status === "pending" ||
    (row.status === "scheduled" && (row.scheduledFor?.getTime() ?? 0) <= now));

/** This board's posts, newest first, the unsettled ones read again. */
export const listPosts = async (
  db: Db,
  boardId: string,
  doFetch: Fetch = fetch,
  now = Date.now()
): Promise<SocialPost[]> => {
  const rows = await db
    .select()
    .from(schema.socialPosts)
    .where(eq(schema.socialPosts.boardId, boardId))
    .orderBy(desc(schema.socialPosts.createdAt))
    .limit(LIST_LIMIT);
  if (!zernioKey()) {
    return rows.map(shown);
  }
  const stale = rows.filter((r) => unsettled(r, now)).slice(0, REFRESH_LIMIT);
  const fresh = new Map<string, Row>();
  await Promise.all(
    stale.map(async (row) => {
      try {
        const { data, ok } = await call(
          `/posts/${encodeURIComponent(row.providerId ?? "")}`,
          { method: "GET" },
          doFetch
        );
        if (!ok) {
          return;
        }
        const outcome = readOutcome(data);
        if (outcome.status === row.status) {
          return;
        }
        const [saved] = await db
          .update(schema.socialPosts)
          .set({ ...outcome, updatedAt: new Date() })
          .where(eq(schema.socialPosts.id, row.id))
          .returning();
        if (saved) {
          fresh.set(saved.id, saved);
        }
      } catch {
        // Shown as last known; read again on the next listing.
      }
    })
  );
  return rows.map((row) => shown(fresh.get(row.id) ?? row));
};

/** Cancels a scheduled post: Zernio deletes it before it goes out. */
export const cancelPost = async (
  db: Db,
  boardId: string,
  id: unknown,
  doFetch: Fetch = fetch
): Promise<{ error: string; status: number } | { post: SocialPost }> => {
  if (typeof id !== "string") {
    return { error: "No such post", status: 404 };
  }
  const [row] = await db
    .select()
    .from(schema.socialPosts)
    .where(
      and(
        eq(schema.socialPosts.id, id),
        eq(schema.socialPosts.boardId, boardId)
      )
    )
    .limit(1);
  if (!row) {
    return { error: "No such post on this board", status: 404 };
  }
  if (row.status !== "scheduled" || !row.providerId) {
    return { error: "Only a scheduled post can be cancelled", status: 409 };
  }
  const { data, ok } = await call(
    `/posts/${encodeURIComponent(row.providerId)}`,
    { method: "DELETE" },
    doFetch
  );
  if (!ok) {
    return {
      error: reasonOf(data) ?? "Zernio could not cancel it",
      status: 502,
    };
  }
  const [saved] = await db
    .update(schema.socialPosts)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(eq(schema.socialPosts.id, row.id))
    .returning();
  return { post: shown(saved ?? row) };
};
