import { BillingAdmin } from "@/components/billing/BillingAdmin";
import { baseURL, requireAdmin } from "@/lib/auth";
import { billingConfig, fieldStates } from "@/lib/settings";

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
      live={config.stripeKey.startsWith("sk_live_")}
      on={Boolean(config.stripeKey)}
      pricing={config.pricing}
    />
  );
}
