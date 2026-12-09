import { BillingAdmin } from "@/components/billing/BillingAdmin";
import { baseURL, requireAdmin } from "@/lib/auth";
import { billingConfig, fieldStates } from "@/lib/settings";

const LIVE_KEY = /^(sk|rk)_live_/;

/** The Stripe settings and the plans' words, for admins. */
export default async function BillingPage() {
  await requireAdmin();
  const [config, fields] = await Promise.all([billingConfig(), fieldStates()]);
  return (
    <BillingAdmin
      endpoint={`${baseURL()}/api/billing/webhook`}
      fields={{
        key: fields["billing.stripeKey"],
        webhook: fields["billing.stripeWebhookSecret"],
      }}
      // A restricted live key (rk_live_) charges for real too.
      live={LIVE_KEY.test(config.stripeKey)}
      on={Boolean(config.stripeKey)}
      pricing={config.pricing}
    />
  );
}
