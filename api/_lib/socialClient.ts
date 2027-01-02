import { sanitizeKitDoc } from "../../config/brandKit.js";
import { containedBy } from "../../config/graph.js";
import {
  cleanPlanned,
  GUIDE_PLATFORMS,
  type GuidePlatform,
  type GuidePost,
  MAX_CAPTION,
  postKey,
  reconnectRefusal,
  shownPosts,
  withPost,
} from "../../config/guideSocialPosts.js";
import { clientSocialPath } from "../../config/kitSlug.js";
import { rowToBoardDto, rowToItemDto } from "./boardDto.js";
import { loadItems } from "./boardItemsStore.js";
import { usesKitPaints, withKitPaints } from "./boardKitPaints.js";
import type { BoardRow } from "./boards.js";
import { recordVersion } from "./boardVersions.js";
import { componentsUsedBy } from "./brandComponents.js";
import {
  type BrandKitDto,
  loadKit,
  loadKits,
  writeKitVersion,
} from "./brandKitStore.js";
import type { getSql } from "./db.js";
import { withoutOwnerFrames } from "./ownerFrames.js";
import { kitSlugOf, socialAction } from "./socialActions.js";

/**
 * The client's own Social posts page (/brand/<slug>/social?k=<token>), with
 * no login: the token in the link is the key, and it opens one kit only.
 *
 *   POST /api/boards?client=<token> {action:"kit"}                the kit
 *   POST /api/boards?client=<token> {action:"board", boardId}     a post's board
 *   POST /api/boards?client=<token> {action:"savePost", post, next}
 *   POST /api/boards?client=<token> {action:"saveWords", post, edits}
 *   POST /api/boards?client=<token> {action:"social" | "socialPost" | …}
 *
 * A client sees and edits the kit's posts (platform, caption, the words on
 * the picture), connects their own accounts and posts to them. They can't
 * remove or add posts, open boards, disconnect accounts or replace the link.
 * Every board and post they touch must be one of the kit's posts. Replacing
 * the link (socialNewLink) stops the old one.
 */

type Sql = ReturnType<typeof getSql>;
type Json = Record<string, unknown>;
interface Out {
  body: unknown;
  status: number;
}

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;
const MAX_WORDS = 2000;
const MAX_EDITS = 40;

/** The Zernio actions a client may take; disconnecting and the link are the owner's. */
const SOCIAL_ACTIONS = new Set([
  "social",
  "socialPosts",
  "socialPost",
  "socialPhoto",
  "socialHandDone",
  "socialCancel",
  "socialReschedule",
  "socialConnect",
  "socialBoards",
]);

/** Requests per token per minute, per server instance: enough to work, not to hammer. */
const PER_MINUTE = 120;
const seen = new Map<string, number[]>();
const tooMany = (token: string): boolean => {
  const now = Date.now();
  const recent = (seen.get(token) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  seen.set(token, recent);
  if (seen.size > 5000) {
    seen.clear();
  }
  return recent.length > PER_MINUTE;
};

const fail = (status: number, error: string): Out => ({
  body: { error },
  status,
});

const kitByToken = async (sql: Sql, token: unknown) => {
  if (!(typeof token === "string" && TOKEN.test(token))) {
    return null;
  }
  const rows = (await sql`
    SELECT kit_id FROM social_profiles WHERE connect_token = ${token} LIMIT 1
  `) as { kit_id: string }[];
  return rows[0]?.kit_id ?? null;
};

/** A post as the client names it, if it is one of the kit's they can see. */
const ownPost = (posts: GuidePost[], raw: unknown): GuidePost | null => {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const key = postKey(raw as GuidePost);
  return shownPosts(posts).find((p) => postKey(p) === key) ?? null;
};

/** The kit without the owner's drafts, which stay in the admin. */
const forClient = <K extends BrandKitDto | null>(kit: K): K =>
  kit && {
    ...kit,
    doc: { ...kit.doc, socialPosts: shownPosts(kit.doc.socialPosts) },
    resolvedDoc: {
      ...kit.resolvedDoc,
      socialPosts: shownPosts(kit.resolvedDoc.socialPosts),
    },
  };

/** A post's board as a client reads it: none of the owner's drafts on it. */
const clientBoard = async (
  sql: Sql,
  boardId: string,
  posts: readonly GuidePost[]
) => {
  const board = await readBoard(sql, boardId);
  return (
    board && { ...board, items: withoutOwnerFrames(board.items ?? [], posts) }
  );
};

export const readBoard = async (sql: Sql, boardId: string) => {
  const rows = (await sql`
    SELECT id, title, cover_url, is_public, slug, created_at, updated_at,
           color_vars
    FROM boards WHERE id::text = ${boardId} LIMIT 1
  `) as BoardRow[];
  const [board] = rows;
  if (!board) {
    return null;
  }
  const loaded = await loadItems(sql, board.id);
  const items = usesKitPaints(loaded)
    ? withKitPaints(loaded, await loadKits(sql).catch(() => []))
    : loaded;
  return {
    ...rowToBoardDto(board, items, [], { isPublicReader: true }, [], undefined),
    access: null,
    components: await componentsUsedBy(sql, items),
  };
};

/**
 * The frame a saved post shows: its own, or the one asked for when its own
 * left the board (a reconnect), checked against the board as it is now.
 */
const framePick = async (
  sql: Sql,
  was: GuidePost,
  asked: unknown,
  posts: readonly GuidePost[]
): Promise<{ frameId: string; refused: string | null }> => {
  if (typeof asked !== "string" || asked === was.frameId) {
    return { frameId: was.frameId, refused: null };
  }
  const items = (await loadItems(sql, was.boardId)).map((row) =>
    rowToItemDto(row, {})
  );
  const frameIds = withoutOwnerFrames(items, posts)
    .filter((i) => i.kind === "frame")
    .map((i) => i.id);
  return {
    frameId: asked,
    refused: reconnectRefusal(was, asked, frameIds, posts),
  };
};

const savePost = async (sql: Sql, kitId: string, input: Json) => {
  const kit = await loadKit(sql, kitId);
  const was = kit ? ownPost(kit.doc.socialPosts, input.post) : null;
  if (!(kit && was)) {
    return fail(404, "That post isn't in this brand kit");
  }
  const next = (input.next ?? {}) as Json;
  const platform =
    typeof next.platform === "string" &&
    Object.hasOwn(GUIDE_PLATFORMS, next.platform)
      ? (next.platform as GuidePlatform)
      : was.platform;
  const caption =
    typeof next.caption === "string"
      ? next.caption.slice(0, MAX_CAPTION)
      : was.caption;
  // A client picks a track only from the kit's own (licensed for it); null
  // or "" takes the track off.
  const tracks = new Set((kit.resolvedDoc.sounds ?? []).map((t) => t.url));
  const { sound: asked } = next;
  let { sound } = was;
  if (asked === null || asked === "") {
    sound = undefined;
  } else if (typeof asked === "string") {
    if (!tracks.has(asked)) {
      return fail(400, "That track isn't in this brand kit");
    }
    sound = asked;
  }
  // null takes the date off; absent leaves it as it was.
  let { plannedFor } = was;
  if (next.plannedFor === null || next.plannedFor === "") {
    plannedFor = undefined;
  } else if (next.plannedFor !== undefined) {
    plannedFor = cleanPlanned(next.plannedFor) ?? was.plannedFor;
  }
  const frame = await framePick(sql, was, next.frameId, kit.doc.socialPosts);
  if (frame.refused) {
    return fail(400, frame.refused);
  }
  const { frameId } = frame;
  const socialPosts = withPost(kit.doc.socialPosts, was, {
    ...was,
    caption,
    frameId,
    plannedFor,
    platform,
    sound,
  });
  await writeKitVersion(
    sql,
    kitId,
    sanitizeKitDoc({ ...kit.doc, socialPosts })
  );
  return { body: forClient(await loadKit(sql, kitId)), status: 200 };
};

/** New words for the text layers inside the post's frame, and nothing else. */
const saveWords = async (sql: Sql, kitId: string, input: Json) => {
  const kit = await loadKit(sql, kitId);
  const post = kit ? ownPost(kit.doc.socialPosts, input.post) : null;
  if (!post) {
    return fail(404, "That post isn't in this brand kit");
  }
  const items = (await loadItems(sql, post.boardId)).map((row) =>
    rowToItemDto(row, {})
  );
  const frame = items.find((i) => i.id === post.frameId && i.kind === "frame");
  if (!frame) {
    return fail(404, "Its frame is no longer on the board");
  }
  const editable = new Set(
    containedBy(frame, items)
      .filter((i) => i.kind === "text" || i.kind === "note")
      .map((i) => i.id)
  );
  const edits = Object.entries((input.edits ?? {}) as Json)
    .filter(
      (entry): entry is [string, string] =>
        editable.has(entry[0]) && typeof entry[1] === "string"
    )
    .slice(0, MAX_EDITS);
  if (edits.length === 0) {
    return fail(400, "Nothing to save");
  }
  await sql.transaction([
    ...edits.map(
      ([id, body]) => sql`
        UPDATE board_items SET body = ${body.slice(0, MAX_WORDS)}
        WHERE board_id = ${post.boardId} AND id = ${id}
      `
    ),
    sql`UPDATE boards SET updated_at = now() WHERE id::text = ${post.boardId}`,
  ]);
  await recordVersion(sql, post.boardId, {
    author: "Client",
    note: "Words changed on the Social posts page",
    source: "visitor",
  }).catch((e: unknown) => console.error("[board version]", e));
  return {
    body: await clientBoard(sql, post.boardId, kit?.doc.socialPosts ?? []),
    status: 200,
  };
};

/** What was sent, without what the owner sent or planned from a draft. */
const withoutDraftsSent = (body: unknown, kit: BrandKitDto | null): unknown => {
  const { posts } = (body ?? {}) as { posts?: { frameId: string | null }[] };
  const all = kit?.doc.socialPosts ?? [];
  const shown = new Set(shownPosts(all).map((post) => post.frameId));
  const drafts = new Set(
    all.map((post) => post.frameId).filter((frameId) => !shown.has(frameId))
  );
  return Array.isArray(posts)
    ? {
        ...(body as object),
        posts: posts.filter((p) => !drafts.has(p.frameId ?? "")),
      }
    : body;
};

export const clientSocial = async (
  sql: Sql,
  token: unknown,
  input: Json,
  origin: string
): Promise<Out> => {
  const kitId = await kitByToken(sql, token);
  if (!kitId) {
    return fail(404, "This link isn't available");
  }
  if (tooMany(token as string)) {
    return fail(429, "Too many requests. Wait a minute and try again.");
  }
  const { action } = input;
  if (action === "kit") {
    const kit = await loadKit(sql, kitId);
    return kit
      ? {
          body: { ...forClient(kit), slug: await kitSlugOf(sql, kitId) },
          status: 200,
        }
      : fail(404, "Brand kit not found");
  }
  if (action === "board") {
    const kit = await loadKit(sql, kitId);
    const posts = kit?.doc.socialPosts ?? [];
    const ok = shownPosts(posts).some((p) => p.boardId === input.boardId);
    const board = ok
      ? await clientBoard(sql, input.boardId as string, posts)
      : null;
    return board ? { body: board, status: 200 } : fail(404, "Board not found");
  }
  if (action === "savePost") {
    return await savePost(sql, kitId, input);
  }
  if (action === "saveWords") {
    return await saveWords(sql, kitId, input);
  }
  if (typeof action === "string" && SOCIAL_ACTIONS.has(action)) {
    const back = `${origin}${clientSocialPath(await kitSlugOf(sql, kitId), token as string)}`;
    const out = await socialAction(kitId, input, back);
    return action === "socialPosts"
      ? { ...out, body: withoutDraftsSent(out.body, await loadKit(sql, kitId)) }
      : out;
  }
  return fail(400, "Unknown action");
};
