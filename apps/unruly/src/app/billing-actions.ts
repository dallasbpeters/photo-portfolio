"use server";
import { revalidatePath } from "next/cache";
import { baseURL, requireAdmin } from "@/lib/auth";
import { billingState, syncSeats } from "@/lib/billing";
import { captureServerEvent } from "@/lib/posthog-server";
import { cleanPricing } from "@/lib/pricing";
import { billingConfig, saveField } from "@/lib/settings";
import { stripeCall } from "@/lib/stripeApi";
import { requireOwner } from "@/lib/team";

/**
 * Billing. An admin sets the plans, the Pricing page's words, the Stripe
 * keys and Stripe's webhook (made for you). A team's owner starts the Team
 * plan for their team, and opens Stripe's own page for its card and
 * invoices, from the Team page.
 */

export interface BillingResult {
  error: string | null;
  /** Something to say, when it worked. */
  note?: string;
  /** Where to send the browser: Stripe's checkout or billing page. */
  url?: string;
}

const failed = (e: unknown): BillingResult => ({
  error: e instanceof Error ? e.message : "That didn't work.",
});

const refreshed = (note?: string): BillingResult => {
  revalidatePath("/admin/billing");
  revalidatePath("/team");
  revalidatePath("/pricing");
  return { error: null, note };
};

const LIVE_KEY = /^(sk|rk)_live_/;
const ANY_KEY = /^(sk|rk)_(test|live)_/;
const WEBHOOK_SECRET = /^whsec_/;

/** The events the app's Stripe webhook needs. */
const STRIPE_EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
];

/** Saves the plans and the Pricing page's words, checked and cleaned. */
export async function savePricing(pricing: unknown): Promise<BillingResult> {
  try {
    const me = await requireAdmin();
    const clean = cleanPricing(pricing);
    await saveField("billing.pricing", JSON.stringify(clean), me.email);
    return refreshed("Saved. The Pricing page shows it now.");
  } catch (e) {
    return failed(e);
  }
}

/**
 * The Stripe keys. Blank keeps what is there. A live key is refused unless
 * `live` is ticked, so test billing can't turn into real charges by a paste.
 */
export async function saveStripeKeys(input: {
  live: boolean;
  stripeKey: string;
  webhookSecret: string;
}): Promise<BillingResult> {
  try {
    const me = await requireAdmin();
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
    if (key) {
      // Checked with Stripe before it is kept: a typo shows now.
      await stripeCall(key, "balance");
    }
    await Promise.all([
      key ? saveField("billing.stripeKey", key, me.email) : null,
      hook ? saveField("billing.stripeWebhookSecret", hook, me.email) : null,
    ]);
    return refreshed("Saved.");
  } catch (e) {
    return failed(e);
  }
}

interface StripeEndpoint {
  id: string;
  secret?: string;
  url: string;
}

/**
 * Makes the app's webhook in Stripe — this address, these events — and
 * keeps its signing secret. Any earlier one for this address is removed
 * first, so there is only ever one.
 */
export async function connectStripeWebhook(): Promise<BillingResult> {
  try {
    const me = await requireAdmin();
    const config = await billingConfig();
    const url = `${baseURL()}/api/billing/webhook`;
    const list = await stripeCall<{ data: StripeEndpoint[] }>(
      config.stripeKey,
      "webhook_endpoints?limit=100"
    );
    await Promise.all(
      list.data
        .filter((e) => e.url === url)
        .map((e) =>
          stripeCall(
            config.stripeKey,
            `webhook_endpoints/${e.id}`,
            {},
            "DELETE"
          )
        )
    );
    const made = await stripeCall<StripeEndpoint>(
      config.stripeKey,
      "webhook_endpoints",
      {
        description: "Unruly Authors billing",
        enabled_events: STRIPE_EVENTS,
        url,
      }
    );
    if (!made.secret) {
      throw new Error("Stripe made the webhook but sent no secret.");
    }
    await saveField("billing.stripeWebhookSecret", made.secret, me.email);
    return refreshed(`Stripe now tells ${url} about the plan.`);
  } catch (e) {
    return failed(e);
  }
}

/** Which Stripe account the key opens, and whether it is live. */
export async function checkStripe(): Promise<BillingResult> {
  try {
    await requireAdmin();
    const config = await billingConfig();
    const account = await stripeCall<{
      business_profile?: { name?: string | null };
      email?: string | null;
      id: string;
    }>(config.stripeKey, "account");
    const name = account.business_profile?.name || account.email || account.id;
    const mode = LIVE_KEY.test(config.stripeKey) ? "live" : "test";
    return { error: null, note: `Connected to ${name}, in ${mode} mode.` };
  } catch (e) {
    return failed(e);
  }
}

export async function startTeamPlan(): Promise<BillingResult> {
  try {
    const { me, team: mine } = await requireOwner();
    const { config, paid, pricing, sub, used } = await billingState(mine.id);
    if (paid) {
      throw new Error("The Team plan is already on.");
    }
    const { checkout, team } = pricing;
    const session = await stripeCall<{ url: string }>(
      config.stripeKey,
      "checkout/sessions",
      {
        ...(checkout.promotionCodes ? { allow_promotion_codes: true } : {}),
        ...(checkout.automaticTax ? { automatic_tax: { enabled: true } } : {}),
        ...(checkout.collectAddress
          ? { billing_address_collection: "required" }
          : {}),
        cancel_url: `${baseURL()}/start`,
        client_reference_id: mine.id,
        ...(sub?.customerId
          ? { customer: sub.customerId }
          : { customer_email: me.email }),
        line_items: [
          {
            price_data: {
              currency: team.currency,
              product_data: { name: checkout.productName },
              recurring: { interval: team.interval },
              unit_amount: team.seatCents,
            },
            quantity: Math.max(used, team.minSeats),
          },
        ],
        mode: "subscription",
        subscription_data: {
          metadata: { app: "unruly-authors", teamId: mine.id },
          ...(team.trialDays ? { trial_period_days: team.trialDays } : {}),
        },
        success_url: `${baseURL()}/start?started=1`,
      }
    );
    await captureServerEvent(me.id, "team_checkout_started", {
      interval: team.interval,
      seats: Math.max(used, team.minSeats),
      trial_days: team.trialDays ?? 0,
    });
    return { error: null, url: session.url };
  } catch (e) {
    return failed(e);
  }
}

/** Stripe's own page: card, invoices, cancel. */
export async function openBillingPortal(): Promise<BillingResult> {
  try {
    const { team: mine } = await requireOwner();
    const { config, sub } = await billingState(mine.id);
    if (!sub?.customerId) {
      throw new Error("Start the Team plan first.");
    }
    const session = await stripeCall<{ url: string }>(
      config.stripeKey,
      "billing_portal/sessions",
      { customer: sub.customerId, return_url: `${baseURL()}/team` }
    );
    return { error: null, url: session.url };
  } catch (e) {
    return failed(e);
  }
}

/** The team's seats to its members now, by hand. */
export async function syncSeatsNow(): Promise<BillingResult> {
  const { team: mine } = await requireOwner();
  await syncSeats(mine.id);
  return refreshed();
}
