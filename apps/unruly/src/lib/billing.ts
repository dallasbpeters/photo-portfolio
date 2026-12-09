import "server-only";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { subscription, teamSetting, user } from "@/db/schema";
import { isPaid } from "./pricing";
import { billingConfig } from "./settings";
import { stripeCall } from "./stripeApi";
import { activeMembers } from "./team";

/**
 * Each team's plan: Team, paid per author through Stripe by the team's
 * owner. A seat is a member who isn't blocked. When members join or leave,
 * the subscription's quantity follows (Stripe prorates). Until a Stripe
 * key is set, billing is off and nothing is limited.
 */

export type SubscriptionRow = typeof subscription.$inferSelect;

export const seatsUsed = async (teamId: string) => {
  const [row] = await db()
    .select({ n: count() })
    .from(user)
    .where(activeMembers(teamId));
  return row?.n ?? 0;
};

export const currentSubscription = async (
  teamId: string
): Promise<SubscriptionRow | null> => {
  try {
    const [row] = await db()
      .select()
      .from(subscription)
      .where(eq(subscription.id, teamId));
    return row ?? null;
  } catch {
    return null;
  }
};

/**
 * A team let in without paying (team_setting "billing.free" = "true"), set
 * by an admin in the database: never by its owner, whose settings form
 * takes only the feed's own keys. It counts as paid everywhere and is
 * never sent to checkout.
 */
export const FREE_TEAM_KEY = "billing.free";

const teamIsFree = async (teamId: string): Promise<boolean> => {
  const [row] = await db()
    .select({ value: teamSetting.value })
    .from(teamSetting)
    .where(
      and(eq(teamSetting.teamId, teamId), eq(teamSetting.key, FREE_TEAM_KEY))
    );
  return row?.value === "true";
};

export const billingState = async (teamId: string) => {
  const [config, sub, used, free] = await Promise.all([
    billingConfig(),
    currentSubscription(teamId),
    seatsUsed(teamId),
    teamIsFree(teamId),
  ]);
  return {
    config,
    free,
    on: Boolean(config.stripeKey),
    paid: free || isPaid(sub?.status),
    pricing: config.pricing,
    sub,
    used,
  };
};

/**
 * May one more person join the team? Always, when billing is off or the
 * plan is paid (the seat is added to the bill). Otherwise no: the owner
 * starts the Team plan first. Members already in keep their accounts.
 */
export const mayAddSeat = async (teamId: string): Promise<string | null> => {
  const { on, paid } = await billingState(teamId);
  return on && !paid ? "The team's plan isn't active. Start it on Team." : null;
};

/** Is the team's plan in force? Always, while billing is off. */
export const teamActive = async (teamId: string) => {
  const { on, paid } = await billingState(teamId);
  return !on || paid;
};

interface StripeSubscription {
  cancel_at: number | null;
  current_period_end?: number;
  customer: string;
  id: string;
  items: {
    data: {
      current_period_end?: number;
      id: string;
      price: { unit_amount: number | null };
      quantity: number;
    }[];
  };
  metadata?: Record<string, string>;
  status: string;
  trial_end: number | null;
}

const at = (seconds: number | null | undefined) =>
  seconds ? new Date(seconds * 1000) : null;

/**
 * Which team a subscription pays for: the team named in its metadata at
 * checkout, or, for one made before teams, the row that already has it.
 */
const teamFor = async (sub: StripeSubscription) => {
  if (sub.metadata?.teamId) {
    return sub.metadata.teamId;
  }
  const [row] = await db()
    .select({ id: subscription.id })
    .from(subscription)
    .where(eq(subscription.stripeId, sub.id));
  return row?.id ?? null;
};

/** Keeps what Stripe says about the subscription, on its team's row. */
export const recordSubscription = async (sub: StripeSubscription) => {
  const teamId = await teamFor(sub);
  if (!teamId) {
    console.error(`Stripe subscription ${sub.id} names no team.`);
    return;
  }
  const [item] = sub.items.data;
  const row = {
    cancelAt: at(sub.cancel_at),
    customerId: sub.customer,
    itemId: item?.id ?? null,
    periodEnd: at(item?.current_period_end ?? sub.current_period_end),
    seatCents: item?.price.unit_amount ?? null,
    seats: item?.quantity ?? 0,
    status: sub.status,
    stripeId: sub.id,
    trialEnd: at(sub.trial_end),
    updatedAt: new Date(),
  };
  await db()
    .insert(subscription)
    .values({ ...row, id: teamId })
    .onConflictDoUpdate({ set: row, target: subscription.id });
};

export const fetchSubscription = async (key: string, id: string) =>
  stripeCall<StripeSubscription>(key, `subscriptions/${id}`);

/**
 * Sets the team's paid seats to its members. Never throws: a failed change
 * is logged, and the next one catches up. No team, nothing to do.
 */
export const syncSeats = async (teamId: string | null | undefined) => {
  if (!teamId) {
    return;
  }
  try {
    const { config, paid, sub, used } = await billingState(teamId);
    if (!(config.stripeKey && paid && sub?.stripeId && sub.itemId)) {
      return;
    }
    const seats = Math.max(used, config.pricing.team.minSeats);
    if (seats === sub.seats) {
      return;
    }
    const updated = await stripeCall<StripeSubscription>(
      config.stripeKey,
      `subscriptions/${sub.stripeId}`,
      {
        items: [{ id: sub.itemId, quantity: seats }],
        proration_behavior: "create_prorations",
      }
    );
    await recordSubscription(updated);
  } catch (e) {
    console.error("Seats not synced with Stripe:", e);
  }
};

/** Stripe ended this subscription: its team has no plan now. */
export const clearSubscription = async (stripeId: string) => {
  await db().delete(subscription).where(eq(subscription.stripeId, stripeId));
};
