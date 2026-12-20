import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import {
  type ConnectInfo,
  cleanPostRequest,
  isZernioId,
  type KitSocial,
  networkForKind,
  networkOf,
  type PinBoard,
  type SocialAccount,
  type SocialPost,
  type SocialPostRequest,
  type SocialPostStatus,
} from "../../config/socialPost.js";
import type { getDb } from "./orm.js";
import { schema } from "./orm.js";

/**
 * A brand kit's social posting through Zernio (patches 059 and 060), served
 * through existing endpoints so the project stays under Vercel's function
 * limit:
 *
 *   POST /api/brand-kits/<id> {action:"social"}              accounts, link
 *   POST /api/brand-kits/<id> {action:"socialConnect", network}  sign-in URL
 *   POST /api/brand-kits/<id> {action:"socialDisconnect", accountId}
 *   POST /api/brand-kits/<id> {action:"socialNewLink"}       replace the link
 *   POST /api/brand-kits/<id> {action:"socialBoards", accountId}  pin boards
 *   POST /api/brand-kits/<id> {action:"socialPost", ...}     post or schedule
 *   POST /api/brand-kits/<id> {action:"socialPosts"}         the kit's posts
 *   POST /api/brand-kits/<id> {action:"socialCancel", id}    cancel one
 *   GET  /api/boards?connect=<token>[&network=x]             the client's link
 *
 * Each kit has its own Zernio profile, made the first time it is asked for,
 * so one client's posts only ever go to that client's accounts. The client
 * connects through the network's own sign-in; Zernio keeps the login and
 * the schedule.
 */

type Db = ReturnType<typeof getDb>;
type Fetch = typeof fetch;
type Row = typeof schema.socialPosts.$inferSelect;
type Json = Record<string, unknown>;
interface Failure {
  error: string;
  status: number;
}

const API = "https://zernio.com/api/v1";
/** Posts listed for a kit, newest first. */
const LIST_LIMIT = 60;
/** Posts whose status is read again from Zernio on one listing. */
const REFRESH_LIMIT = 8;
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;
const NOT_SET = "Posting is not set up: add ZERNIO_API_KEY.";

export const zernioKey = (): string => process.env.ZERNIO_API_KEY?.trim() ?? "";

export const zernioCall = async (
  path: string,
  init: { body?: unknown; method: "DELETE" | "GET" | "POST" | "PUT" },
  doFetch: Fetch
): Promise<{ data: Json; ok: boolean }> => {
  const response = await doFetch(`${API}${path}`, {
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    headers: {
      Authorization: `Bearer ${zernioKey()}`,
      "Content-Type": "application/json",
    },
    method: init.method,
  });
  const data = (await response.json().catch(() => ({}))) as Json;
  return { data, ok: response.ok };
};

const list = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);

const str = (v: unknown): string | null =>
  typeof v === "string" && v !== "" ? v : null;

/** Zernio's reason for a refusal, wherever it put it. */
const reasonOf = (data: Json): string | null =>
  str(data.error) ?? str(data.message);

/** Twenty-two characters of base64url: unguessable, short enough to send. */
const newToken = (): string => crypto.randomBytes(16).toString("base64url");

/** The kit's profile row, made (with its Zernio profile) the first time. */
export const profileFor = async (
  db: Db,
  kitId: string,
  doFetch: Fetch = fetch
): Promise<{ connectToken: string; profileId: string } | null> => {
  const [had] = await db
    .select()
    .from(schema.socialProfiles)
    .where(eq(schema.socialProfiles.kitId, kitId))
    .limit(1);
  if (had) {
    return had;
  }
  const [kit] = await db
    .select({ name: schema.brandKits.name })
    .from(schema.brandKits)
    .where(eq(schema.brandKits.id, kitId))
    .limit(1);
  if (!kit) {
    return null;
  }
  // Zernio wants each profile's name unique: the kit's id keeps it so.
  const { data, ok } = await zernioCall(
    "/profiles",
    {
      body: { externalId: kitId, name: `${kit.name} · ${kitId.slice(0, 8)}` },
      method: "POST",
    },
    doFetch
  );
  const profileId = str((data.profile as Json | undefined)?._id);
  if (!(ok && profileId)) {
    throw new Error(reasonOf(data) ?? "Zernio could not make a profile");
  }
  const [made] = await db
    .insert(schema.socialProfiles)
    .values({ connectToken: newToken(), kitId, profileId })
    .onConflictDoNothing()
    .returning();
  // Made at the same moment elsewhere: that one stands.
  return made ?? (await profileFor(db, kitId, doFetch));
};

/** The profile's connected accounts, in the networks this app posts to. */
export const accountsOf = async (
  profileId: string,
  doFetch: Fetch = fetch
): Promise<SocialAccount[]> => {
  const { data, ok } = await zernioCall(
    `/accounts?profileId=${encodeURIComponent(profileId)}`,
    { method: "GET" },
    doFetch
  );
  if (!ok) {
    throw new Error(reasonOf(data) ?? "Zernio did not answer");
  }
  return list(data.accounts).flatMap((raw) => {
    const network = networkOf(raw.platform);
    const id = str(raw._id);
    return network && id && raw.isActive !== false
      ? [
          {
            id,
            name: str(raw.displayName) ?? str(raw.username) ?? network.label,
            network: network.id,
          },
        ]
      : [];
  });
};

/** The kit's accounts and its client link, the profile made if need be. */
export const kitSocial = async (
  db: Db,
  kitId: string,
  doFetch: Fetch = fetch
): Promise<KitSocial | Failure> => {
  if (!zernioKey()) {
    return { accounts: [], configured: false, token: null };
  }
  const profile = await profileFor(db, kitId, doFetch);
  if (!profile) {
    return { error: "Brand kit not found", status: 404 };
  }
  return {
    accounts: await accountsOf(profile.profileId, doFetch),
    configured: true,
    token: profile.connectToken,
  };
};

/** The network's sign-in page, returning to `returnTo` when done. */
export const connectUrl = async (
  profileId: string,
  network: unknown,
  returnTo: string,
  doFetch: Fetch = fetch
): Promise<{ authUrl: string } | Failure> => {
  const known = networkOf(network);
  if (!known) {
    return { error: "That network can't be connected here.", status: 400 };
  }
  const query = new URLSearchParams({ profileId, redirect_url: returnTo });
  const { data, ok } = await zernioCall(
    `/connect/${known.id}?${query}`,
    { method: "GET" },
    doFetch
  );
  const authUrl = str(data.authUrl);
  return ok && authUrl
    ? { authUrl }
    : { error: reasonOf(data) ?? "Zernio could not start it", status: 502 };
};

/** Disconnects an account, if it is one of this profile's. */
export const disconnect = async (
  profileId: string,
  accountId: unknown,
  doFetch: Fetch = fetch
): Promise<{ ok: true } | Failure> => {
  const accounts = await accountsOf(profileId, doFetch);
  if (!accounts.some((a) => a.id === accountId)) {
    return { error: "That account isn't connected to this kit", status: 404 };
  }
  const { data, ok } = await zernioCall(
    `/accounts/${accountId as string}`,
    { method: "DELETE" },
    doFetch
  );
  return ok
    ? { ok: true }
    : {
        error: reasonOf(data) ?? "Zernio could not disconnect it",
        status: 502,
      };
};

/** A new client link; the old one stops working. */
export const newLink = async (db: Db, kitId: string): Promise<string> => {
  const token = newToken();
  await db
    .update(schema.socialProfiles)
    .set({ connectToken: token })
    .where(eq(schema.socialProfiles.kitId, kitId));
  return token;
};

/** The boards a Pinterest account of this profile can pin to. */
export const pinBoards = async (
  profileId: string,
  accountId: unknown,
  doFetch: Fetch = fetch
): Promise<PinBoard[]> => {
  if (!isZernioId(accountId)) {
    return [];
  }
  const accounts = await accountsOf(profileId, doFetch);
  if (!accounts.some((a) => a.id === accountId)) {
    return [];
  }
  const { data, ok } = await zernioCall(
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

/** Zernio's post states, in the few the page shows. */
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
  if (!data.post) {
    return {
      error: reasonOf(data) ?? "Zernio refused it",
      postUrl: null,
      providerId: null,
      status: "error",
    };
  }
  const post = data.post as Json;
  const entry = list(post.platforms)[0] ?? {};
  const status = STATUS[String(post.status)] ?? "pending";
  return {
    error:
      status === "error"
        ? (str(entry.errorMessage) ?? "The network refused it")
        : null,
    postUrl: str(entry.platformPostUrl),
    providerId: str(post._id),
    status,
  };
};

export const shown = (row: Row): SocialPost => ({
  accountId: row.accountId,
  boardId: row.boardId,
  // Set by hand: marked done here, with no picture sent.
  byHand: row.imageUrl === "",
  caption: row.caption,
  createdAt: row.createdAt.toISOString(),
  error: row.error,
  frameId: row.frameId,
  id: row.id,
  imageUrl: row.imageUrl,
  kind: row.postKind,
  network: row.network,
  postUrl: row.postUrl,
  scheduledFor: row.scheduledFor?.toISOString() ?? null,
  status: row.status as SocialPostStatus,
});

/** What one network needs beyond the file and words, in Zernio's v1 names. */
const platformData = (request: SocialPostRequest): Json | null => {
  if (request.pinBoardId) {
    return { boardId: request.pinBoardId };
  }
  if (request.kind === "instagram-story") {
    return { contentType: "story" };
  }
  const { tiktok } = request;
  if (tiktok) {
    return {
      tiktokSettings: {
        allow_comment: tiktok.allowComment,
        allow_duet: tiktok.allowDuet,
        allow_stitch: tiktok.allowStitch,
        // The page shows the video before posting, and the poster ticked
        // TikTok's terms (cleanPostRequest refuses a post without it).
        content_preview_confirmed: true,
        express_consent_given: true,
        privacy_level: tiktok.privacy,
        video_made_with_ai: tiktok.madeWithAi,
      },
    };
  }
  return null;
};

/** The body Zernio takes for one file to one account. */
export const zernioPost = (request: SocialPostRequest): Json => {
  const data = platformData(request);
  const video = networkForKind(request.kind)?.video === true;
  return {
    // A Story carries no caption.
    content: request.kind === "instagram-story" ? "" : request.caption,
    mediaItems: [{ type: video ? "video" : "image", url: request.imageUrl }],
    platforms: [
      {
        accountId: request.accountId,
        platform: request.network,
        ...(data && { platformSpecificData: data }),
      },
    ],
    ...(request.scheduledFor
      ? { scheduledFor: request.scheduledFor }
      : { publishNow: true }),
  };
};

/** Posts one picture to one of the kit's accounts, now or later. */
export const sendPost = async (
  db: Db,
  kitId: string,
  body: Json,
  doFetch: Fetch = fetch
): Promise<Failure | { post: SocialPost }> => {
  if (!zernioKey()) {
    return { error: NOT_SET, status: 503 };
  }
  const request = cleanPostRequest(body);
  if ("error" in request) {
    return { error: request.error, status: 400 };
  }
  const profile = await profileFor(db, kitId, doFetch);
  if (!profile) {
    return { error: "Brand kit not found", status: 404 };
  }
  // Only this kit's own accounts, on the network claimed.
  const accounts = await accountsOf(profile.profileId, doFetch);
  if (
    !accounts.some(
      (a) => a.id === request.accountId && a.network === request.network
    )
  ) {
    return { error: "That account isn't connected to this kit.", status: 400 };
  }
  const [row] = await db
    .insert(schema.socialPosts)
    .values({
      accountId: request.accountId,
      boardId: request.boardId,
      caption: request.caption,
      frameId: request.frameId,
      imageUrl: request.imageUrl,
      kitId,
      network: request.network,
      postKind: request.kind,
      scheduledFor: request.scheduledFor
        ? new Date(request.scheduledFor)
        : null,
    })
    .returning();
  if (!row) {
    throw new Error("The post could not be saved");
  }
  const outcome = await zernioCall(
    "/posts",
    { body: zernioPost(request), method: "POST" },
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
  return { post: shown(saved ?? row) };
};

/** A post that may have changed at Zernio since it was last read. */
const unsettled = (row: Row, now: number): boolean =>
  Boolean(row.providerId) &&
  (row.status === "pending" ||
    (row.status === "scheduled" && (row.scheduledFor?.getTime() ?? 0) <= now));

/** The kit's posts, newest first, the unsettled ones read again. */
export const listPosts = async (
  db: Db,
  kitId: string,
  doFetch: Fetch = fetch,
  now = Date.now()
): Promise<SocialPost[]> => {
  const rows = await db
    .select()
    .from(schema.socialPosts)
    .where(eq(schema.socialPosts.kitId, kitId))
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
        const { data, ok } = await zernioCall(
          `/posts/${encodeURIComponent(row.providerId ?? "")}`,
          { method: "GET" },
          doFetch
        );
        const outcome = ok ? readOutcome(data) : null;
        if (!outcome || outcome.status === row.status) {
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
  kitId: string,
  id: unknown,
  doFetch: Fetch = fetch
): Promise<Failure | { post: SocialPost }> => {
  if (typeof id !== "string") {
    return { error: "No such post", status: 404 };
  }
  const [row] = await db
    .select()
    .from(schema.socialPosts)
    .where(
      and(eq(schema.socialPosts.id, id), eq(schema.socialPosts.kitId, kitId))
    )
    .limit(1);
  if (!row) {
    return { error: "No such post for this kit", status: 404 };
  }
  if (row.status !== "scheduled" || !row.providerId) {
    return { error: "Only a scheduled post can be cancelled", status: 409 };
  }
  const { data, ok } = await zernioCall(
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

/** The kit a client link opens, or null for a link that isn't one. */
export const profileByToken = async (db: Db, token: unknown) => {
  if (!(typeof token === "string" && TOKEN.test(token))) {
    return null;
  }
  const [row] = await db
    .select({
      kitName: schema.brandKits.name,
      profileId: schema.socialProfiles.profileId,
    })
    .from(schema.socialProfiles)
    .innerJoin(
      schema.brandKits,
      eq(schema.brandKits.id, schema.socialProfiles.kitId)
    )
    .where(eq(schema.socialProfiles.connectToken, token))
    .limit(1);
  return row ?? null;
};

/**
 * The client's link: the kit's name and what is connected; with a network,
 * that network's sign-in page, returning to the link.
 */
export const clientConnect = async (
  db: Db,
  token: unknown,
  network: unknown,
  origin: string,
  doFetch: Fetch = fetch
): Promise<ConnectInfo | Failure | { authUrl: string }> => {
  if (!zernioKey()) {
    return { error: NOT_SET, status: 503 };
  }
  const found = await profileByToken(db, token);
  if (!found) {
    return { error: "This link isn't available", status: 404 };
  }
  if (network !== undefined) {
    return await connectUrl(
      found.profileId,
      network,
      `${origin}/connect/${token as string}`,
      doFetch
    );
  }
  return {
    accounts: await accountsOf(found.profileId, doFetch),
    kitName: found.kitName,
  };
};
