"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { draft, profile, user } from "@/db/schema";
import { isPostUrl } from "@/drafts/postLink";
import type { Draft, DraftStatus, PostPlace, Profile } from "@/drafts/types";
import { baseURL, requireUser } from "@/lib/auth";
import { toDraft } from "@/lib/data";
import { sendEmail } from "@/lib/email";
import { reviewEmail } from "@/lib/emails";
import { searchFeeds } from "@/lib/feedSearch";
import type { FeedHit } from "@/lib/feedSearchParse";
import { logToPostHog } from "@/lib/posthog-logger";
import { captureServerEvent } from "@/lib/posthog-server";
import { teamIdOf } from "@/lib/team";
import { emit } from "@/lib/webhooks";
import { storiesFromFeeds } from "@/stories/load";

/**
 * Every change the screens make, each checked against the signed-in
 * person: a draft or profile is only ever theirs. Inputs are cut to size
 * here, whatever the browser sent.
 */

const MAX_TEXT = 6000;
const MAX_TITLE = 300;
const MAX_LIST = 50;
const STATUSES: DraftStatus[] = ["draft", "in-review", "posted"];

const words = (value: unknown, max: number) =>
  typeof value === "string" ? value.slice(0, max) : "";

const list = (value: unknown) =>
  (Array.isArray(value) ? value : [])
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim().slice(0, 80))
    .slice(0, MAX_LIST);

const newId = () => crypto.randomUUID();

const HTTPS = /^https:\/\//i;
const MAX_FEEDS = 20;

/** A person's feed addresses: web addresses only, each once, 20 at most. */
const feedList = (value: unknown) =>
  [
    ...new Set(
      (Array.isArray(value) ? value : [])
        .filter((v): v is string => typeof v === "string")
        .map((v) => v.trim())
        .filter((v) => HTTPS.test(v) && URL.canParse(v))
    ),
  ].slice(0, MAX_FEEDS);

export interface FeedCheck {
  count: number;
  /** The feed's own name (its title), when it has one. */
  name: string | null;
  problem: string | null;
}

/**
 * Reads one feed address, saving nothing: what the Add button checks before
 * a feed joins the person's list.
 */
export async function checkMyFeed(address: string): Promise<FeedCheck> {
  await requireUser();
  const clean = address.trim();
  if (!(HTTPS.test(clean) && URL.canParse(clean))) {
    return {
      count: 0,
      name: null,
      problem: "Paste the feed's whole address, starting with https://",
    };
  }
  const stories = await storiesFromFeeds([clean]);
  if (!stories.length) {
    return {
      count: 0,
      name: null,
      problem:
        "No stories came from that address. Check it's a feed: for a site or a Substack, try its address with /feed at the end.",
    };
  }
  return {
    count: stories.length,
    name: stories[0]?.sources[0]?.name ?? null,
    problem: null,
  };
}

/**
 * Feeds to add, found by words (Substack, Feedly, Google News, Hacker
 * News) or by a site's address. Saves nothing: Add does, after a read.
 */
export async function findFeeds(query: string): Promise<FeedHit[]> {
  await requireUser();
  return searchFeeds(words(query, 200));
}

/** Tells every other admin a post is waiting for them. */
const askForReview = async (me: { id: string; name: string }, saved: Draft) => {
  const admins = await db()
    .select({ email: user.email, id: user.id })
    .from(user)
    .where(eq(user.role, "admin"));
  await sendEmail(
    reviewEmail(
      admins.filter((a) => a.id !== me.id).map((a) => a.email),
      me.name,
      saved.storyTitle,
      `${baseURL()}/review#${saved.id}`
    )
  );
};

/** What a webhook is told about a draft: enough to find it, not the person's profile. */
const hookData = (me: { email: string; name: string }, saved: Draft) => ({
  author: { email: me.email, name: me.name },
  id: saved.id,
  storyId: saved.storyId,
  storyTitle: saved.storyTitle,
  text: saved.text,
  url: `${baseURL()}/drafts/${saved.id}`,
});

/** The author's own integrations, their team's, and the site's. */
const audienceOf = async (me: { id: string }) => ({
  teamId: await teamIdOf(me.id),
  userId: me.id,
});

/** Emails and webhooks for a draft that has just changed status. */
const announce = async (
  me: { email: string; id: string; name: string },
  was: DraftStatus | null,
  saved: Draft
) => {
  if (goneForReview(was, saved.status)) {
    await askForReview(me, saved);
    await captureServerEvent(me.id, "draft_sent_for_review", {
      angle: saved.angle,
      draft_id: saved.id,
    });
    await emit("draft.in_review", hookData(me, saved), await audienceOf(me));
  }
  if (saved.status === "posted" && was !== "posted") {
    await emit("draft.posted", hookData(me, saved), await audienceOf(me));
    await captureServerEvent(me.id, "draft_posted", {
      angle: saved.angle,
      draft_id: saved.id,
    });
  }
};

/** A draft has just gone for review: it wasn't in review, and now is. */
const goneForReview = (was: DraftStatus | null, now: DraftStatus) =>
  now === "in-review" && was !== "in-review";

export interface DraftInput {
  angle: string;
  id?: string;
  status?: DraftStatus;
  storyId: string;
  storyTitle: string;
  text: string;
}

/** Saves a draft (a new one without an id) and returns it as stored. */
export async function saveDraft(input: DraftInput): Promise<Draft> {
  const me = await requireUser();
  const status = STATUSES.includes(input.status ?? "draft")
    ? (input.status ?? "draft")
    : "draft";
  const values = {
    angle: words(input.angle, 40) || "seen",
    postedAt: status === "posted" ? new Date() : null,
    status,
    storyId: words(input.storyId, 200),
    storyTitle: words(input.storyTitle, MAX_TITLE),
    text: words(input.text, MAX_TEXT),
    updatedAt: new Date(),
  };
  if (input.id) {
    const mine = and(eq(draft.id, input.id), eq(draft.userId, me.id));
    const [was] = await db()
      .select({ status: draft.status })
      .from(draft)
      .where(mine);
    // Posted already: when it went out stays when it went out.
    const stillPosted = was?.status === "posted" && status === "posted";
    const [row] = await db()
      .update(draft)
      .set(stillPosted ? { ...values, postedAt: undefined } : values)
      .where(mine)
      .returning();
    if (!row) {
      throw new Error("That draft isn't yours, or is gone.");
    }
    revalidatePath("/", "layout");
    const saved = toDraft(row);
    await announce(me, was ? (was.status as DraftStatus) : null, saved);
    return saved;
  }
  const [row] = await db()
    .insert(draft)
    .values({ ...values, id: newId(), userId: me.id })
    .returning();
  revalidatePath("/", "layout");
  if (!row) {
    throw new Error("The draft could not be saved.");
  }
  const saved = toDraft(row);
  await captureServerEvent(me.id, "draft_created", {
    angle: saved.angle,
    draft_id: saved.id,
    status: saved.status,
  });
  logToPostHog("Draft created", {
    angle: saved.angle,
    draft_id: saved.id,
    status: saved.status,
  });
  await announce(me, null, saved);
  return saved;
}

const PLACES: PostPlace[] = ["linkedin", "substack"];

/**
 * The author opened LinkedIn or Substack to post it. Kept on the draft, so
 * the app asks "did it go out?" until they answer, wherever they look.
 */
export async function openedToPost(id: string, where: PostPlace) {
  const me = await requireUser();
  if (!PLACES.includes(where)) {
    return;
  }
  await db()
    .update(draft)
    .set({ postOpenedAt: new Date(), postOpenedOn: where })
    .where(and(eq(draft.id, id), eq(draft.userId, me.id)));
  revalidatePath("/", "layout");
}

/** Not out yet: stop asking until they open it to post again. */
export async function notPostedYet(id: string) {
  const me = await requireUser();
  await db()
    .update(draft)
    .set({ postOpenedAt: null, postOpenedOn: null })
    .where(and(eq(draft.id, id), eq(draft.userId, me.id)));
  revalidatePath("/", "layout");
}

/**
 * It went out: posted now, with the post's link when they paste one (a
 * LinkedIn or Substack address, or none).
 */
export async function markPosted(
  id: string,
  url = "",
  /** The words as they are now, when the page has unsaved typing. */
  text?: string
): Promise<Draft> {
  const me = await requireUser();
  const link = url.trim();
  if (link && !isPostUrl(link)) {
    throw new Error("That isn't a LinkedIn or Substack link.");
  }
  const mine = and(eq(draft.id, id), eq(draft.userId, me.id));
  const [was] = await db()
    .select({ status: draft.status })
    .from(draft)
    .where(mine);
  if (!was) {
    throw new Error("That draft isn't yours, or is gone.");
  }
  const [row] = await db()
    .update(draft)
    .set({
      postOpenedAt: null,
      ...(was.status === "posted" ? {} : { postedAt: new Date() }),
      ...(link ? { postUrl: link } : {}),
      ...(typeof text === "string" ? { text: words(text, MAX_TEXT) } : {}),
      status: "posted",
      updatedAt: new Date(),
    })
    .where(mine)
    .returning();
  if (!row) {
    throw new Error("That draft isn't yours, or is gone.");
  }
  revalidatePath("/", "layout");
  const saved = toDraft(row);
  await announce(me, was.status as DraftStatus, saved);
  return saved;
}

export async function deleteDraft(id: string): Promise<void> {
  const me = await requireUser();
  await db()
    .delete(draft)
    .where(and(eq(draft.id, id), eq(draft.userId, me.id)));
  revalidatePath("/", "layout");
}

export async function saveProfile(patch: Partial<Profile>): Promise<void> {
  const me = await requireUser();
  if (typeof patch.name === "string" && patch.name.trim()) {
    await db()
      .update(user)
      .set({ name: patch.name.trim().slice(0, 120), updatedAt: new Date() })
      .where(eq(user.id, me.id));
  }
  const values = {
    ...(patch.delivery
      ? {
          delivery: ["email", "slack", "app"].includes(patch.delivery)
            ? patch.delivery
            : "email",
        }
      : {}),
    ...(patch.deliveryTime
      ? { deliveryTime: words(patch.deliveryTime, 5) }
      : {}),
    ...(patch.feeds ? { feeds: feedList(patch.feeds) } : {}),
    ...(patch.never ? { never: list(patch.never) } : {}),
    ...(patch.role === undefined ? {} : { role: words(patch.role, 120) }),
    ...(patch.topics ? { topics: list(patch.topics) } : {}),
    ...(patch.voiceSamples === undefined
      ? {}
      : { voiceSamples: words(patch.voiceSamples, 20_000) }),
    updatedAt: new Date(),
  };
  await db()
    .insert(profile)
    .values({ ...values, userId: me.id })
    .onConflictDoUpdate({ set: values, target: profile.userId });
  revalidatePath("/", "layout");
}
