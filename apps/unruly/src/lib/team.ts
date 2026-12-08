import "server-only";
import { and, eq, isNull, not, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { team, user } from "@/db/schema";
import { requireUser } from "./auth";

/**
 * Teams: each one a paying customer. The person who signs up and pays owns
 * the team; the people they invite are its members. An admin runs the site
 * and belongs to no team unless they joined one like anyone else.
 */

export type TeamRow = typeof team.$inferSelect;

export interface MyTeam {
  owner: boolean;
  team: TeamRow;
}

/** The person's team, and whether they own it. Null when they have none. */
export const teamOf = async (userId: string): Promise<MyTeam | null> => {
  const [row] = await db()
    .select({ team })
    .from(user)
    .innerJoin(team, eq(team.id, user.teamId))
    .where(eq(user.id, userId));
  return row ? { owner: row.team.ownerId === userId, team: row.team } : null;
};

/** Just the team's id, for routing an event to the team's integrations. */
export const teamIdOf = async (userId: string): Promise<string | null> => {
  const [row] = await db()
    .select({ teamId: user.teamId })
    .from(user)
    .where(eq(user.id, userId));
  return row?.teamId ?? null;
};

/** The signed-in person and their team, or a trip to start one. */
export const requireTeam = async () => {
  const me = await requireUser();
  const mine = await teamOf(me.id);
  if (!mine) {
    redirect("/start");
  }
  return { me, ...mine };
};

/** The signed-in team owner and their team, or back to the Wire. */
export const requireOwner = async () => {
  const mine = await requireTeam();
  if (!mine.owner) {
    redirect("/wire");
  }
  return mine;
};

/** A team's members who aren't blocked: its seats in use. */
export const activeMembers = (teamId: string) =>
  and(
    eq(user.teamId, teamId),
    or(isNull(user.banned), not(eq(user.banned, true)))
  );

/** A team's owner, for emails sent on the team's behalf. */
export const ownerOf = async (teamId: string) => {
  const [row] = await db()
    .select({ email: user.email, id: user.id, name: user.name })
    .from(team)
    .innerJoin(user, eq(user.id, team.ownerId))
    .where(eq(team.id, teamId));
  return row ?? null;
};
