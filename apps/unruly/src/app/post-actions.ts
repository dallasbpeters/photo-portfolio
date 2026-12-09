"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { draft } from "@/db/schema";
import type { Draft, DraftStatus } from "@/drafts/types";
import { type Acted, acted } from "@/lib/acted";
import { baseURL, requireUser } from "@/lib/auth";
import { teamActive } from "@/lib/billing";
import { toDraft } from "@/lib/data";
import { announce } from "@/lib/draftEvents";
import { teamIdOf } from "@/lib/team";
import {
  cancelPost,
  disconnectAccount,
  type LinkedInAccount,
  linkedInConnectUrl,
  linkedInOf,
  profileIdFor,
  sendToLinkedIn,
  zernioReady,
} from "@/lib/zernio";

/**
 * Posting to the author's own LinkedIn through Zernio: connecting the
 * account, sending a draft now or at a time, and taking a scheduled one
 * back. The site's Zernio key is the site's; each author's account is
 * their own.
 */

const MAX_TEXT = 3000;
/** How far ahead a post may be scheduled: a year. */
const MAX_AHEAD_MS = 365 * 24 * 60 * 60 * 1000;
/** Closer than this is "now". */
const SOON_MS = 60_000;

export interface LinkedInState {
  account: LinkedInAccount | null;
  /** Posting is set up on the site (the Zernio key is there). */
  ready: boolean;
}

/** Whether the author's LinkedIn is connected for posting. */
async function linkedInStateNow(): Promise<LinkedInState> {
  const me = await requireUser();
  if (!zernioReady()) {
    return { account: null, ready: false };
  }
  return { account: await linkedInOf(await profileIdFor(me)), ready: true };
}

/** LinkedIn's sign-in page, coming back to `back` (a page of this app). */
async function connectLinkedInNow(back: string): Promise<string> {
  const me = await requireUser();
  const page = back.startsWith("/") && !back.startsWith("//") ? back : "/desk";
  return linkedInConnectUrl(
    await profileIdFor(me),
    `${baseURL()}${page}${page.includes("?") ? "&" : "?"}connected=linkedin`
  );
}

async function disconnectLinkedInNow(): Promise<void> {
  const me = await requireUser();
  const account = await linkedInOf(await profileIdFor(me));
  if (account) {
    await disconnectAccount(account.id);
  }
}

/** The time to send at, checked: null for now. */
const timeOf = (at: string | null): Date | null => {
  if (!at) {
    return null;
  }
  const when = new Date(at);
  if (Number.isNaN(when.getTime())) {
    throw new Error("That time can't be used.");
  }
  const ahead = when.getTime() - Date.now();
  if (ahead > MAX_AHEAD_MS) {
    throw new Error("Pick a time within a year.");
  }
  return ahead < SOON_MS ? null : when;
};

/**
 * Sends a draft to the author's LinkedIn: now, or at `at` (scheduled).
 * The words sent are the ones given, saved with it.
 */
async function sendDraftNow(
  id: string,
  text: string,
  at: string | null
): Promise<Draft> {
  const me = await requireUser();
  const teamId = await teamIdOf(me.id);
  if (teamId && !(await teamActive(teamId))) {
    throw new Error("Your team's plan isn't active.");
  }
  const when = timeOf(at);
  const words = text.trim().slice(0, MAX_TEXT);
  if (!words) {
    throw new Error("There's nothing to post.");
  }
  const mine = and(eq(draft.id, id), eq(draft.userId, me.id));
  const [was] = await db().select().from(draft).where(mine);
  if (!was) {
    throw new Error("That draft isn't yours, or is gone.");
  }
  if (was.status === "posted" || was.status === "scheduled") {
    throw new Error(
      was.status === "posted"
        ? "It's posted already."
        : "It's scheduled already."
    );
  }
  const account = await linkedInOf(await profileIdFor(me));
  if (!account) {
    throw new Error("Connect your LinkedIn first.");
  }
  const sent = await sendToLinkedIn(
    account.id,
    words,
    when ? when.toISOString() : null
  );
  const failed = sent.status === "failed";
  const scheduled = Boolean(when) && !failed;
  let status: DraftStatus = was.status as DraftStatus;
  if (scheduled) {
    status = "scheduled";
  } else if (!failed) {
    status = "posted";
  }
  const [row] = await db()
    .update(draft)
    .set({
      postError: failed ? sent.error : null,
      postOpenedAt: null,
      providerPostId: failed ? null : sent.providerId,
      scheduledFor: scheduled ? when : null,
      status,
      text: words,
      updatedAt: new Date(),
      ...(status === "posted"
        ? { postedAt: new Date(), postUrl: sent.postUrl }
        : {}),
    })
    .where(mine)
    .returning();
  if (!row) {
    throw new Error("That draft isn't yours, or is gone.");
  }
  revalidatePath("/", "layout");
  const saved = toDraft(row);
  await announce(me, was.status as DraftStatus, saved);
  if (failed) {
    throw new Error(sent.error ?? "LinkedIn refused it.");
  }
  return saved;
}

/** Takes a scheduled post back: it doesn't go out, and is a draft again. */
async function unscheduleNow(id: string): Promise<Draft> {
  const me = await requireUser();
  const mine = and(eq(draft.id, id), eq(draft.userId, me.id));
  const [was] = await db().select().from(draft).where(mine);
  if (was?.status !== "scheduled") {
    throw new Error("It isn't scheduled.");
  }
  if (was.providerPostId) {
    await cancelPost(was.providerPostId);
  }
  const [row] = await db()
    .update(draft)
    .set({
      providerPostId: null,
      scheduledFor: null,
      status: "draft",
      updatedAt: new Date(),
    })
    .where(mine)
    .returning();
  revalidatePath("/", "layout");
  if (!row) {
    throw new Error("That draft is gone.");
  }
  return toDraft(row);
}

// What the pages call: each answers with its value or why it didn't work
// (lib/acted), since a thrown reason is hidden in production.

export async function linkedInState(): Promise<Acted<LinkedInState>> {
  return await acted(linkedInStateNow);
}

export async function connectLinkedIn(back: string): Promise<Acted<string>> {
  return await acted(() => connectLinkedInNow(back));
}

export async function disconnectLinkedIn(): Promise<Acted<void>> {
  return await acted(disconnectLinkedInNow);
}

export async function sendDraft(
  id: string,
  text: string,
  at: string | null
): Promise<Acted<Draft>> {
  return await acted(() => sendDraftNow(id, text, at));
}

export async function unschedule(id: string): Promise<Acted<Draft>> {
  return await acted(() => unscheduleNow(id));
}
