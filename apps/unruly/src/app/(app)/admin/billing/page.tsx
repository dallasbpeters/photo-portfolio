import { BillingAdmin } from "@/components/billing/BillingAdmin";
import { baseURL, requireAdmin } from "@/lib/auth";
import { billingState } from "@/lib/billing";
import { fieldStates } from "@/lib/settings";

/** The team's plan, its seats, and the Stripe settings behind it. */
export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ started?: string }>;
}) {
  await requireAdmin();
  const [state, fields, { started }] = await Promise.all([
    billingState(),
    fieldStates(),
    searchParams,
  ]);
  const { sub } = state;
  return (
    <BillingAdmin
      endpoint={`${baseURL()}/api/billing/webhook`}
      fields={{
        key: fields["billing.stripeKey"],
        webhook: fields["billing.stripeWebhookSecret"],
      }}
      live={state.config.stripeKey.startsWith("sk_live_")}
      on={state.on}
      paid={state.paid}
      seatCents={state.seatCents}
      started={started === "1"}
      sub={
        sub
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
