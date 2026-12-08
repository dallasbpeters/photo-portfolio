"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import { draft, user } from "@/db/schema";
import {
  auth,
  baseURL,
  pendingInvites,
  requireAdmin,
  SET_PASSWORD_PATH,
} from "@/lib/auth";
import { syncSeats } from "@/lib/billing";
import { sendEmail } from "@/lib/email";
import {
  type AccessChange,
  accessEmail,
  answerEmail,
  type Verdict,
} from "@/lib/emails";
import { captureServerEvent } from "@/lib/posthog-server";
import { teamIdOf } from "@/lib/team";
import { emit } from "@/lib/webhooks";

/**
 * What an admin does to accounts, through Better Auth's admin plugin, which
 * checks the caller is an admin again on every call. An admin can't demote,
 * block or delete themselves, so the app is never left with no admin by
 * accident.
 *
 * Nobody is handed a password: a new person gets an email with a link to
 * set their own, and an admin can send that link again at any time.
 */

export interface AdminResult {
  error: string | null;
}

const done = (): AdminResult => {
  revalidatePath("/admin");
  return { error: null };
};

const failed = (e: unknown): AdminResult => ({
  error: e instanceof Error ? e.message : "That didn't work.",
});

const notMe = async (userId: string) => {
  const me = await requireAdmin();
  if (me.id === userId) {
    throw new Error("You can't do that to your own account.");
  }
  return me;
};

const personOf = async (userId: string) => {
  const [row] = await db()
    .select({ email: user.email, name: user.name })
    .from(user)
    .where(eq(user.id, userId));
  if (!row) {
    throw new Error("That account is gone.");
  }
  return row;
};

/** Tells the person what an admin changed. A failed send doesn't undo it. */
const tell = async (userId: string, change: AccessChange) => {
  await sendEmail(accessEmail(await personOf(userId), change, baseURL()));
};

/** Emails a link to set a password: an invite, when `by` is the admin. */
const sendLink = async (email: string, by?: string) => {
  if (by) {
    pendingInvites.set(email, by);
  }
  try {
    await auth().api.requestPasswordReset({
      body: { email, redirectTo: SET_PASSWORD_PATH },
      headers: await headers(),
    });
  } finally {
    pendingInvites.delete(email);
  }
};

/** A password nobody knows: the person sets their own from the invite. */
const unusablePassword = () => `${crypto.randomUUID()}${crypto.randomUUID()}`;

export async function addPerson(input: {
  email: string;
  name: string;
  role: "admin" | "user";
}): Promise<AdminResult> {
  try {
    const me = await requireAdmin();
    // Someone an admin adds belongs to no team, so takes no seat: they
    // start a team, or join one with an owner's invite code.
    const email = input.email.trim().toLowerCase();
    await auth().api.createUser({
      body: {
        email,
        name: input.name.trim() || email,
        password: unusablePassword(),
        role: input.role === "admin" ? "admin" : "user",
      },
      headers: await headers(),
    });
    await sendLink(email, me.name);
    await captureServerEvent(me.id, "team_member_added", {
      role: input.role === "admin" ? "admin" : "user",
    });
    return done();
  } catch (e) {
    return failed(e);
  }
}

/** Emails the person a fresh link to set their password. */
export async function sendPasswordLink(userId: string): Promise<AdminResult> {
  try {
    await requireAdmin();
    await sendLink((await personOf(userId)).email);
    return done();
  } catch (e) {
    return failed(e);
  }
}

export async function renamePerson(
  userId: string,
  name: string
): Promise<AdminResult> {
  try {
    await requireAdmin();
    const clean = name.trim().slice(0, 120);
    if (!clean) {
      throw new Error("A name can't be empty.");
    }
    await db()
      .update(user)
      .set({ name: clean, updatedAt: new Date() })
      .where(eq(user.id, userId));
    return done();
  } catch (e) {
    return failed(e);
  }
}

export async function setRole(
  userId: string,
  role: "admin" | "user"
): Promise<AdminResult> {
  try {
    await notMe(userId);
    await auth().api.setRole({
      body: { role, userId },
      headers: await headers(),
    });
    await tell(userId, role === "admin" ? "admin" : "author");
    return done();
  } catch (e) {
    return failed(e);
  }
}

export async function setBlocked(
  userId: string,
  blocked: boolean
): Promise<AdminResult> {
  try {
    await notMe(userId);
    if (blocked) {
      await auth().api.banUser({
        body: { banReason: "Blocked by an admin", userId },
        headers: await headers(),
      });
    } else {
      await auth().api.unbanUser({
        body: { userId },
        headers: await headers(),
      });
    }
    await tell(userId, blocked ? "blocked" : "unblocked");
    await syncSeats(await teamIdOf(userId));
    return done();
  } catch (e) {
    return failed(e);
  }
}

export async function removePerson(userId: string): Promise<AdminResult> {
  try {
    await notMe(userId);
    const teamId = await teamIdOf(userId);
    await auth().api.removeUser({ body: { userId }, headers: await headers() });
    await syncSeats(teamId);
    return done();
  } catch (e) {
    return failed(e);
  }
}

/**
 * An admin's answer to a post in review. Either way the post goes back to
 * its author as a draft — approved to post, or with a note to work from —
 * and the author is told by email.
 */
export async function answerReview(
  draftId: string,
  verdict: Verdict,
  note: string
): Promise<AdminResult> {
  try {
    const me = await requireAdmin();
    const [row] = await db()
      .update(draft)
      .set({ status: "draft", updatedAt: new Date() })
      .where(and(eq(draft.id, draftId), eq(draft.status, "in-review")))
      .returning({
        storyTitle: draft.storyTitle,
        text: draft.text,
        userId: draft.userId,
      });
    if (!row) {
      throw new Error("That post isn't waiting for review any more.");
    }
    const author = await personOf(row.userId);
    const url = `${baseURL()}/drafts/${draftId}`;
    await sendEmail(
      answerEmail(author, verdict, {
        by: me.name,
        note: note.slice(0, 2000),
        storyTitle: row.storyTitle,
        url,
      })
    );
    await emit(
      verdict === "approved" ? "draft.approved" : "draft.sent_back",
      {
        author,
        by: { email: me.email, name: me.name },
        id: draftId,
        note,
        storyTitle: row.storyTitle,
        text: row.text,
        url,
      },
      { teamId: await teamIdOf(row.userId), userId: row.userId }
    );
    await captureServerEvent(me.id, "draft_review_answered", {
      draft_id: draftId,
      has_note: note.trim().length > 0,
      verdict,
    });
    revalidatePath("/review");
    return { error: null };
  } catch (e) {
    return failed(e);
  }
}
