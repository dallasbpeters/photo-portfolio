import "server-only";
import { and, count, eq, not } from "drizzle-orm";
import { db } from "@/db";
import { subscription, user } from "@/db/schema";
import { DEFAULT_SEAT_CENTS, isPaid } from "./plans";
import { billingConfig } from "./settings";
import { stripeCall } from "./stripeApi";

/**
 * The team's plan: Team, paid per author through Stripe. A seat is a
 * person with an account who isn't blocked. When people join or leave,
 * the subscription's quantity follows (Stripe prorates). Until a Stripe
 * key is set, billing is off and nothing is limited.
 */

const TEAM = "team";

export type SubscriptionRow = typeof subscription.$inferSelect;

export const seatsUsed = async () => {
  const [row] = await db()
    .select({ n: count() })
    .from(user)
    .where(not(eq(user.banned, true)));
  return row?.n ?? 0;
};

export const currentSubscription =
  async (): Promise<SubscriptionRow | null> => {
    try {
      const [row] = await db()
        .select()
        .from(subscription)
        .where(eq(subscription.id, TEAM));
      return row ?? null;
    } catch {
      return null;
    }
  };

export const billingState = async () => {
  const config = await billingConfig(DEFAULT_SEAT_CENTS);
  const [sub, used] = await Promise.all([currentSubscription(), seatsUsed()]);
  const on = Boolean(config.stripeKey);
  return {
    config,
    on,
    paid: isPaid(sub?.status),
    seatCents: config.seatCents,
    sub,
    used,
  };
};

/**
 * May one more person join? Always, when billing is off or the plan is
 * paid (the seat is added to the bill). Otherwise no: an admin starts the
 * Team plan first. People who already have accounts keep them.
 */
export const mayAddSeat = async (): Promise<string | null> => {
  const { on, paid } = await billingState();
  return on && !paid
    ? "Start the Team plan on Admin → Billing to add people."
    : null;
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
  status: string;
  trial_end: number | null;
}

const at = (seconds: number | null | undefined) =>
  seconds ? new Date(seconds * 1000) : null;

/** Keeps what Stripe says about the subscription. */
export const recordSubscription = async (sub: StripeSubscription) => {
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
    .values({ ...row, id: TEAM })
    .onConflictDoUpdate({ set: row, target: subscription.id });
};

export const fetchSubscription = async (key: string, id: string) =>
  stripeCall<StripeSubscription>(key, `subscriptions/${id}`);

/**
 * Sets the paid seats to the people with accounts. Never throws: a failed
 * change is logged, and the next one catches up.
 */
export const syncSeats = async () => {
  try {
    const { config, paid, sub, used } = await billingState();
    if (!(config.stripeKey && paid && sub?.stripeId && sub.itemId)) {
      return;
    }
    const seats = Math.max(used, 1);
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

export const clearSubscription = async () => {
  await db()
    .delete(subscription)
    .where(and(eq(subscription.id, TEAM)));
};
