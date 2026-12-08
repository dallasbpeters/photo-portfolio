import { type NextRequest, NextResponse } from "next/server";
import {
  clearSubscription,
  fetchSubscription,
  recordSubscription,
} from "@/lib/billing";
import { logToPostHog } from "@/lib/posthog-logger";
import { captureServerEvent } from "@/lib/posthog-server";
import { billingConfig } from "@/lib/settings";
import { stripeSigned } from "@/lib/stripeApi";

/**
 * Stripe tells the app about each team's subscription here. Set this
 * address in Stripe → Developers → Webhooks, with these events:
 * checkout.session.completed, customer.subscription.created,
 * customer.subscription.updated, customer.subscription.deleted. Put the
 * webhook's signing secret on Admin → Billing.
 */

export const dynamic = "force-dynamic";

interface StripeEvent {
  data: { object: { id: string; subscription?: string | null } };
  type: string;
}

const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
]);

const subscriptionIdOf = (
  type: string,
  object: StripeEvent["data"]["object"]
) => {
  if (type === "checkout.session.completed") {
    return object.subscription ?? null;
  }
  return SUBSCRIPTION_EVENTS.has(type) ? object.id : null;
};

export async function POST(request: NextRequest) {
  const config = await billingConfig();
  const body = await request.text();
  if (
    !stripeSigned(
      request.headers.get("stripe-signature"),
      body,
      config.webhookSecret
    )
  ) {
    logToPostHog("Stripe webhook rejected: bad signature", {}, "warn");
    return NextResponse.json({ error: "Bad signature." }, { status: 400 });
  }
  const event = JSON.parse(body) as StripeEvent;
  const {
    data: { object },
  } = event;
  // Read the subscription back from Stripe, so the app keeps Stripe's
  // latest word rather than an event that may arrive out of order.
  const id = subscriptionIdOf(event.type, object);
  if (id) {
    await recordSubscription(await fetchSubscription(config.stripeKey, id));
  }
  // The webhook has no signed-in user: DISTINCT_ID marks the gap to follow up
  if (event.type === "checkout.session.completed") {
    await captureServerEvent("DISTINCT_ID", "team_subscription_started");
  }
  if (event.type === "customer.subscription.deleted") {
    await clearSubscription(object.id);
    await captureServerEvent("DISTINCT_ID", "team_subscription_canceled");
  }
  logToPostHog("Stripe webhook processed", { stripe_event_type: event.type });
  return NextResponse.json({ received: true });
}
