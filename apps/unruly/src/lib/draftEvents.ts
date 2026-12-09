import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import type { Draft, DraftStatus } from "@/drafts/types";
import { baseURL } from "@/lib/auth";
import { sendEmail } from "@/lib/email";
import { reviewEmail } from "@/lib/emails";
import { captureServerEvent } from "@/lib/posthog-server";
import { teamIdOf } from "@/lib/team";
import { emit } from "@/lib/webhooks";

/**
 * What happens when a draft changes status: emails, the integrations'
 * webhooks and the analytics event. Shared by saving a draft by hand and
 * by a post that goes out on its own (scheduled through Zernio).
 */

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
export const announce = async (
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
