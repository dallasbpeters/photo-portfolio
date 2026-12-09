import { and, asc, count, desc, eq, isNull } from "drizzle-orm";
import { TeamAdmin } from "@/components/team/TeamAdmin";
import { db } from "@/db";
import { draft, invite, user } from "@/db/schema";
import { billingState } from "@/lib/billing";
import { requireOwner } from "@/lib/team";

/** The owner's team: its plan, its members, and the invites still open. */
export default async function TeamPage() {
  const { me, team } = await requireOwner();
  const [state, members, invites] = await Promise.all([
    billingState(team.id),
    db()
      .select({
        banned: user.banned,
        drafts: count(draft.id),
        email: user.email,
        id: user.id,
        name: user.name,
      })
      .from(user)
      .leftJoin(draft, eq(draft.userId, user.id))
      .where(eq(user.teamId, team.id))
      .groupBy(user.id)
      .orderBy(asc(user.createdAt)),
    db()
      .select()
      .from(invite)
      .where(and(eq(invite.teamId, team.id), isNull(invite.acceptedAt)))
      .orderBy(desc(invite.createdAt)),
  ]);
  const { sub } = state;
  return (
    <TeamAdmin
      invites={invites.map((i) => ({
        code: i.code,
        email: i.email,
        expired: i.expiresAt < new Date(),
        expiresAt: i.expiresAt.toISOString(),
        id: i.id,
        name: i.name,
      }))}
      meId={me.id}
      members={members.map((m) => ({ ...m, banned: m.banned === true }))}
      name={team.name}
      paid={state.paid}
      pricing={state.pricing}
      sub={
        state.on && sub && !state.free
          ? {
              cancelAt: sub.cancelAt?.toISOString() ?? null,
              periodEnd: sub.periodEnd?.toISOString() ?? null,
              seatCents: sub.seatCents,
              seats: sub.seats,
              status: sub.status,
              trialEnd: sub.trialEnd?.toISOString() ?? null,
            }
          : null
      }
      used={state.used}
    />
  );
}
