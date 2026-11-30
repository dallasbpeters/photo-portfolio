import {
  cleanHandDone,
  cleanPhotoRequest,
  GBP_CATEGORIES,
  GBP_PHOTO_KIND,
  type SocialPost,
} from "../../config/socialPost.js";
import { type getDb, schema } from "./orm.js";
import {
  accountsOf,
  profileFor,
  shown,
  zernioCall,
  zernioKey,
} from "./socialPosts.js";

/**
 * Profile pictures, beside the posts (api/_lib/socialPosts.ts):
 *
 *   POST /api/brand-kits/<id> {action:"socialPhoto", ...}     a Google
 *        Business photo, set as the cover, the profile picture or the logo
 *   POST /api/brand-kits/<id> {action:"socialHandDone", ...}  a picture set
 *        by hand on the network (a LinkedIn banner), marked done
 *
 * Google Business is the one network whose profile pictures Zernio can set.
 * The rest (LinkedIn, Facebook, X, YouTube) have no way for an app to change
 * them, so the page gives the PNG and where to put it, and keeps a note of
 * when it was done.
 */

type Db = ReturnType<typeof getDb>;
type Fetch = typeof fetch;
interface Failure {
  error: string;
  status: number;
}

const str = (v: unknown): string | null =>
  typeof v === "string" && v !== "" ? v : null;

/** Sends a picture to a kit's Google Business account as one of its photos. */
export const sendGbpPhoto = async (
  db: Db,
  kitId: string,
  body: Record<string, unknown>,
  doFetch: Fetch = fetch
): Promise<Failure | { post: SocialPost }> => {
  if (!zernioKey()) {
    return { error: "Posting is not set up: add ZERNIO_API_KEY.", status: 503 };
  }
  const request = cleanPhotoRequest(body);
  if ("error" in request) {
    return { error: request.error, status: 400 };
  }
  const profile = await profileFor(db, kitId, doFetch);
  if (!profile) {
    return { error: "Brand kit not found", status: 404 };
  }
  const accounts = await accountsOf(profile.profileId, doFetch);
  if (
    !accounts.some(
      (a) => a.id === request.accountId && a.network === "googlebusiness"
    )
  ) {
    return {
      error: "That Google Business account isn't connected to this kit.",
      status: 400,
    };
  }
  const label =
    GBP_CATEGORIES.find((c) => c.id === request.category)?.label ?? "Photo";
  const { data, ok } = await zernioCall(
    `/accounts/${request.accountId}/gmb-media`,
    {
      body: {
        category: request.category,
        mediaFormat: "PHOTO",
        sourceUrl: request.imageUrl,
      },
      method: "POST",
    },
    doFetch
  ).catch((e: unknown) => ({
    data: {
      error: e instanceof Error ? e.message : "Zernio did not answer",
    } as Record<string, unknown>,
    ok: false,
  }));
  const [row] = await db
    .insert(schema.socialPosts)
    .values({
      accountId: request.accountId,
      boardId: request.boardId,
      caption: `Set as ${label}`,
      error: ok
        ? null
        : (str(data.error) ?? str(data.message) ?? "Google refused it"),
      frameId: request.frameId,
      imageUrl: request.imageUrl,
      kitId,
      network: "googlebusiness",
      postKind: GBP_PHOTO_KIND,
      status: ok ? "posted" : "error",
    })
    .returning();
  if (!row) {
    throw new Error("The photo could not be saved");
  }
  return { post: shown(row) };
};

/** Notes that a picture was set by hand on its network. */
export const markHandDone = async (
  db: Db,
  kitId: string,
  body: Record<string, unknown>
): Promise<Failure | { post: SocialPost }> => {
  const done = cleanHandDone(body);
  if ("error" in done) {
    return { error: done.error, status: 400 };
  }
  const [row] = await db
    .insert(schema.socialPosts)
    .values({
      boardId: done.boardId,
      caption: "",
      frameId: done.frameId,
      // No picture was sent: the row is a note of what was done by hand.
      imageUrl: "",
      kitId,
      network: done.network,
      postKind: done.kind,
      status: "posted",
    })
    .returning();
  if (!row) {
    throw new Error("It could not be saved");
  }
  return { post: shown(row) };
};
