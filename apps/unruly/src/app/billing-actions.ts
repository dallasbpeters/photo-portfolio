"use server";
import { revalidatePath } from "next/cache";
import { baseURL, requireAdmin } from "@/lib/auth";
import { billingState, syncSeats } from "@/lib/billing";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";
import { saveField } from "@/lib/settings";
import { stripeCall } from "@/lib/stripeApi";

/**
 * What the Billing page does: start the Team plan through Stripe Checkout,
 * open Stripe's own page to change the card or cancel, and keep the price
 * and Stripe keys. Admins only.
 */

export interface BillingResult {
  error: string | null;
  /** Where to send the browser: Stripe's checkout or billing page. */
  url?: string;
}

const failed = (e: unknown): BillingResult => ({
  error: e instanceof Error ? e.message : "That didn't work.",
});

const LIVE_KEY = /^(sk|rk)_live_/;
const ANY_KEY = /^(sk|rk)_(test|live)_/;
const WEBHOOK_SECRET = /^whsec_/;
const PRICE = /^\d+(\.\d{1,2})?$/;

export async function startTeamPlan(): Promise<BillingResult> {
  try {
    const me = await requireAdmin();
    const { config, paid, seatCents, sub, used } = await billingState();
    if (paid) {
      throw new Error("The Team plan is already on.");
    }
    const session = await stripeCall<{ url: string }>(
      config.stripeKey,
      "checkout/sessions",
      {
        cancel_url: `${baseURL()}/admin/billing`,
        client_reference_id: "team",
        ...(sub?.customerId
          ? { customer: sub.customerId }
          : { customer_email: me.email }),
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: `Unruly Authors ${PLANS.team.name}, per author`,
              },
              recurring: { interval: "month" },
              unit_amount: seatCents,
            },
            quantity: Math.max(used, 1),
          },
        ],
        mode: "subscription",
        subscription_data: {
          metadata: { app: "unruly-authors" },
          trial_period_days: TRIAL_DAYS,
        },
        success_url: `${baseURL()}/admin/billing?started=1`,
      }
    );
    return { error: null, url: session.url };
  } catch (e) {
    return failed(e);
  }
}

/** Stripe's own page: card, invoices, cancel. */
export async function openBillingPortal(): Promise<BillingResult> {
  try {
    await requireAdmin();
    const { config, sub } = await billingState();
    if (!sub?.customerId) {
      throw new Error("Start the Team plan first.");
    }
    const session = await stripeCall<{ url: string }>(
      config.stripeKey,
      "billing_portal/sessions",
      { customer: sub.customerId, return_url: `${baseURL()}/admin/billing` }
    );
    return { error: null, url: session.url };
  } catch (e) {
    return failed(e);
  }
}

/** Seats to the people with accounts now, by hand. */
export async function syncSeatsNow(): Promise<BillingResult> {
  await requireAdmin();
  await syncSeats();
  revalidatePath("/admin/billing");
  return { error: null };
}

/**
 * The price per author (in dollars, for new subscriptions) and the Stripe
 * keys. Blank keys stay as they are. A live key is refused unless `live`
 * is ticked, so test billing can't turn into real charges by a paste.
 */
export async function saveBilling(input: {
  live: boolean;
  price: string;
  stripeKey: string;
  webhookSecret: string;
}): Promise<BillingResult> {
  try {
    const me = await requireAdmin();
    const price = input.price.trim();
    if (price && !PRICE.test(price)) {
      throw new Error("Write the price in dollars, like 39 or 39.50.");
    }
    const key = input.stripeKey.trim();
    if (key && !ANY_KEY.test(key)) {
      throw new Error("A Stripe secret key starts with sk_test_ or sk_live_.");
    }
    if (key && LIVE_KEY.test(key) && !input.live) {
      throw new Error(
        "That is a live key. Tick 'Live: real charges' to use it."
      );
    }
    const hook = input.webhookSecret.trim();
    if (hook && !WEBHOOK_SECRET.test(hook)) {
      throw new Error("A Stripe webhook secret starts with whsec_.");
    }
    await Promise.all([
      price
        ? saveField(
            "billing.seatCents",
            String(Math.round(Number(price) * 100)),
            me.email
          )
        : null,
      key ? saveField("billing.stripeKey", key, me.email) : null,
      hook ? saveField("billing.stripeWebhookSecret", hook, me.email) : null,
    ]);
    revalidatePath("/admin/billing");
    revalidatePath("/pricing");
    return { error: null };
  } catch (e) {
    return failed(e);
  }
}
