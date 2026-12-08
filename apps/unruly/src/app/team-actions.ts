"use server";
import { and, eq, gt, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { invite, team, user } from "@/db/schema";
import { baseURL, requireUser } from "@/lib/auth";
import { mayAddSeat, syncSeats, teamActive } from "@/lib/billing";
import { sendEmail } from "@/lib/email";
import { teamInviteEmail } from "@/lib/emails";
import { captureServerEvent } from "@/lib/posthog-server";
import { requireOwner, teamOf } from "@/lib/team";
import { emit } from "@/lib/webhooks";
import { startTeamPlan } from "./billing-actions";

/**
 * Teams. Anyone with an account and no team can start one: they own it,
 * and pay for it (when billing is on). The owner invites people by email;
 * each invite carries a sign-up code, and signing up (or in) with that
 * address and code joins the team and takes a seat.
 */

export interface TeamResult {
  error: string | null;
  note?: string;
  /** Where to send the browser: Stripe's checkout. */
  url?: string;
}

const failed = (e: unknown): TeamResult => ({
  error: e instanceof Error ? e.message : "That didn't work.",
});

const done = (note?: string): TeamResult => {
  revalidatePath("/team");
  revalidatePath("/start");
  return { error: null, note };
};

const INVITE_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;
/** No 0/O or 1/I/L: a code is read off an email and typed. */
const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(CODE_LENGTH)))
    .map((n) => CODE_LETTERS[n % CODE_LETTERS.length])
    .join("");

/** A code as typed: spaces and dashes dropped, capitals. */
const cleanCode = (code: string) => code.replaceAll(/[\s-]/g, "").toUpperCase();

const cleanName = (name: string) => name.trim().slice(0, 80);

/**
 * Starts a team, owned by the signed-in person. With billing on, the
 * answer carries Stripe's checkout; the team opens once Stripe confirms.
 */
export async function startTeam(name: string): Promise<TeamResult> {
  try {
    const me = await requireUser();
    if (await teamOf(me.id)) {
      throw new Error("You are on a team already.");
    }
    const clean = cleanName(name);
    if (!clean) {
      throw new Error("Give your team a name.");
    }
    const id = crypto.randomUUID();
    await db().insert(team).values({ id, name: clean, ownerId: me.id });
    await db()
      .update(user)
      .set({ teamId: id, updatedAt: new Date() })
      .where(eq(user.id, me.id));
    await captureServerEvent(me.id, "team_started");
    if (await teamActive(id)) {
      return done();
    }
    const checkout = await startTeamPlan();
    return checkout.error ? checkout : { error: null, url: checkout.url };
  } catch (e) {
    return failed(e);
  }
}

/** Joins the team an invite is for. The invite must be for this email. */
export async function joinTeam(code: string): Promise<TeamResult> {
  try {
    const me = await requireUser();
    if (await teamOf(me.id)) {
      throw new Error("You are on a team already.");
    }
    const [found] = await db()
      .select()
      .from(invite)
      .where(
        and(
          eq(invite.code, cleanCode(code)),
          isNull(invite.acceptedAt),
          gt(invite.expiresAt, new Date())
        )
      );
    if (!found || found.email !== me.email.toLowerCase()) {
      throw new Error(
        "That code doesn't work for this email. Check it, or ask the team's owner to invite you again."
      );
    }
    const noSeat = await mayAddSeat(found.teamId);
    if (noSeat) {
      throw new Error(noSeat);
    }
    await db()
      .update(user)
      .set({ teamId: found.teamId, updatedAt: new Date() })
      .where(eq(user.id, me.id));
    await db()
      .update(invite)
      .set({ acceptedAt: new Date() })
      .where(eq(invite.id, found.id));
    await syncSeats(found.teamId);
    // The site heard of the account when it was made; now the team hears.
    await emit(
      "user.created",
      { email: me.email, id: me.id, name: me.name, via: "invite" },
      { site: false, teamId: found.teamId }
    );
    await captureServerEvent(me.id, "team_joined");
    return done();
  } catch (e) {
    return failed(e);
  }
}

const sendInvite = async (
  row: typeof invite.$inferSelect,
  teamName: string
) => {
  await sendEmail(
    teamInviteEmail(
      { email: row.email, name: row.name || row.email },
      { by: row.invitedBy, code: row.code, days: INVITE_DAYS, team: teamName },
      baseURL()
    )
  );
};

/** Invites someone to the owner's team, by email, with a fresh code. */
export async function inviteMember(input: {
  email: string;
  name: string;
}): Promise<TeamResult> {
  try {
    const { me, team: mine } = await requireOwner();
    const email = input.email.trim().toLowerCase();
    if (!EMAIL.test(email)) {
      throw new Error("That isn't an email address.");
    }
    const [existing] = await db()
      .select({ teamId: user.teamId })
      .from(user)
      .where(eq(user.email, email));
    if (existing?.teamId === mine.id) {
      throw new Error("They are on the team already.");
    }
    if (existing?.teamId) {
      throw new Error("That person is on another team.");
    }
    const noSeat = await mayAddSeat(mine.id);
    if (noSeat) {
      throw new Error(noSeat);
    }
    // One open invite per address: a new one replaces the last.
    await db()
      .delete(invite)
      .where(
        and(
          eq(invite.teamId, mine.id),
          eq(invite.email, email),
          isNull(invite.acceptedAt)
        )
      );
    const [row] = await db()
      .insert(invite)
      .values({
        code: newCode(),
        email,
        expiresAt: new Date(Date.now() + INVITE_DAYS * DAY_MS),
        id: crypto.randomUUID(),
        invitedBy: me.name,
        name: cleanName(input.name),
        teamId: mine.id,
      })
      .returning();
    if (row) {
      await sendInvite(row, mine.name);
    }
    await captureServerEvent(me.id, "team_member_invited");
    return done(`Invite sent to ${email}.`);
  } catch (e) {
    return failed(e);
  }
}

const openInvite = async (id: string, teamId: string) => {
  const [row] = await db()
    .select()
    .from(invite)
    .where(and(eq(invite.id, id), eq(invite.teamId, teamId)));
  if (!row || row.acceptedAt) {
    throw new Error("That invite is gone.");
  }
  return row;
};

/** Sends the invite again, with a fresh code and a fresh 14 days. */
export async function resendInvite(id: string): Promise<TeamResult> {
  try {
    const { team: mine } = await requireOwner();
    await openInvite(id, mine.id);
    const [row] = await db()
      .update(invite)
      .set({
        code: newCode(),
        expiresAt: new Date(Date.now() + INVITE_DAYS * DAY_MS),
      })
      .where(eq(invite.id, id))
      .returning();
    if (row) {
      await sendInvite(row, mine.name);
    }
    return done(`Invite sent again to ${row?.email}.`);
  } catch (e) {
    return failed(e);
  }
}

export async function cancelInvite(id: string): Promise<TeamResult> {
  try {
    const { team: mine } = await requireOwner();
    await openInvite(id, mine.id);
    await db().delete(invite).where(eq(invite.id, id));
    return done();
  } catch (e) {
    return failed(e);
  }
}

/**
 * Takes a member off the team. Their account, drafts and own integrations
 * stay; they can join another team, or start one.
 */
export async function removeMember(userId: string): Promise<TeamResult> {
  try {
    const { me, team: mine } = await requireOwner();
    if (userId === me.id) {
      throw new Error("You own the team, so you can't leave it.");
    }
    const [row] = await db()
      .update(user)
      .set({ teamId: null, updatedAt: new Date() })
      .where(and(eq(user.id, userId), eq(user.teamId, mine.id)))
      .returning({ id: user.id });
    if (!row) {
      throw new Error("They aren't on the team.");
    }
    await syncSeats(mine.id);
    return done();
  } catch (e) {
    return failed(e);
  }
}

export async function renameTeam(name: string): Promise<TeamResult> {
  try {
    const { team: mine } = await requireOwner();
    const clean = cleanName(name);
    if (!clean) {
      throw new Error("Give your team a name.");
    }
    await db().update(team).set({ name: clean }).where(eq(team.id, mine.id));
    return done("Saved.");
  } catch (e) {
    return failed(e);
  }
}

/** Takes the owner to Stripe's checkout for a team that isn't paid yet. */
export async function payForTeam(): Promise<TeamResult> {
  const checkout = await startTeamPlan();
  return checkout.error ? checkout : { error: null, url: checkout.url };
}
