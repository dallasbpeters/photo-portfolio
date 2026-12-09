import { kitSlugs } from "../../config/kitSlug.js";
import { getSql } from "./db.js";
import { getDb } from "./orm.js";
import {
  cancelPost,
  connectUrl,
  disconnect,
  kitSocial,
  listPosts,
  newLink,
  pinBoards,
  profileFor,
  sendPost,
  zernioKey,
} from "./socialPosts.js";
import { markHandDone, sendGbpPhoto } from "./socialProfileImages.js";
import { reschedulePost } from "./socialReschedule.js";

/**
 * The Social posts page's actions on a kit (POST /api/brand-kits/<id>, owner
 * only): its accounts and client link, connecting and disconnecting, posting
 * and the posts it has made. Each answers a status and a body.
 */

interface Out {
  body: unknown;
  status: number;
}

const failed = (out: object): out is { error: string; status: number } =>
  "error" in out;

const answer = (out: object, ok = 200): Out =>
  failed(out)
    ? { body: { error: out.error }, status: out.status }
    : { body: out, status: ok };

/** The kit's Zernio profile, or the answer to give when there is none. */
const profileOr = async (kitId: string) => {
  if (!zernioKey()) {
    return {
      body: { error: "Posting is not set up: add ZERNIO_API_KEY." },
      status: 503,
    } satisfies Out;
  }
  const profile = await profileFor(getDb(), kitId);
  return (
    profile ??
    ({ body: { error: "Brand kit not found" }, status: 404 } satisfies Out)
  );
};

/** The kit's short name, as the guide's links use it (/brand/<slug>). */
export const kitSlugOf = async (
  sql: ReturnType<typeof getSql>,
  kitId: string
): Promise<string> => {
  const kits = (await sql`SELECT id, name FROM brand_kits`) as {
    id: string;
    name: string;
  }[];
  return kitSlugs(kits).get(kitId) ?? kitId;
};

export const socialAction = async (
  kitId: string,
  body: Record<string, unknown>,
  /** Where a network's sign-in returns to: this kit's Social posts page. */
  returnTo: string
): Promise<Out> => {
  const db = getDb();
  try {
    switch (body.action) {
      case "social": {
        const out = await kitSocial(db, kitId);
        return answer(
          failed(out) ? out : { ...out, slug: await kitSlugOf(getSql(), kitId) }
        );
      }
      case "socialPosts":
        return answer({ posts: await listPosts(db, kitId) });
      case "socialPost":
        return answer(await sendPost(db, kitId, body), 201);
      case "socialPhoto":
        return answer(await sendGbpPhoto(db, kitId, body), 201);
      case "socialHandDone":
        return answer(await markHandDone(db, kitId, body), 201);
      case "socialCancel":
        return answer(await cancelPost(db, kitId, body.id));
      case "socialReschedule":
        return answer(await reschedulePost(db, kitId, body));
      case "socialNewLink": {
        const profile = await profileOr(kitId);
        return "profileId" in profile
          ? answer({ token: await newLink(db, kitId) })
          : profile;
      }
      case "socialConnect":
      case "socialDisconnect":
      case "socialBoards": {
        const profile = await profileOr(kitId);
        if (!("profileId" in profile)) {
          return profile;
        }
        if (body.action === "socialConnect") {
          return answer(
            await connectUrl(profile.profileId, body.network, returnTo)
          );
        }
        if (body.action === "socialDisconnect") {
          return answer(await disconnect(profile.profileId, body.accountId));
        }
        return answer({
          boards: await pinBoards(profile.profileId, body.accountId),
        });
      }
      default:
        return { body: { error: "Unknown action" }, status: 400 };
    }
  } catch (e) {
    console.error(e);
    return {
      body: {
        error: e instanceof Error ? e.message : "Could not reach Zernio",
      },
      status: 502,
    };
  }
};
