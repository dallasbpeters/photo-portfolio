"use client";
import type { FormEvent } from "react";
import {
  type BillingResult,
  checkStripe,
  connectStripeWebhook,
  saveStripeKeys,
} from "@/app/billing-actions";
import { Button } from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";
import type { FieldState } from "@/lib/settings";

/**
 * Stripe, set up from here: the secret key (checked with Stripe as it is
 * saved), then one button that makes the app's webhook in Stripe and keeps
 * its signing secret. Pasting a webhook secret by hand still works.
 */

const FROM: Record<FieldState["from"], string> = {
  admin: "set here",
  env: "from Vercel",
  unset: "not set",
};

const stateOf = (label: string, state: FieldState) =>
  `${label}: ${state.hint ? `${state.hint}, ${FROM[state.from]}` : "not set"}`;

export function StripeSettings({
  endpoint,
  fields,
  live,
  run,
}: {
  endpoint: string;
  fields: { key: FieldState; webhook: FieldState };
  live: boolean;
  run: (job: () => Promise<BillingResult>) => void;
}) {
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    run(async () => {
      const result = await saveStripeKeys({
        live: data.get("live") === "on",
        stripeKey: String(data.get("stripeKey") ?? ""),
        webhookSecret: String(data.get("webhookSecret") ?? ""),
      });
      if (!result.error) {
        form.reset();
      }
      return result;
    });
  };
  const hasKey = Boolean(fields.key.hint);
  return (
    <Card title="Stripe">
      <form aria-label="Stripe" className="form" onSubmit={save}>
        <p className="hint">
          {stateOf("Secret key", fields.key)}
          {hasKey ? ` (${live ? "live: real charges" : "test mode"})` : ""}.{" "}
          {stateOf("Webhook secret", fields.webhook)}.
        </p>
        <label className="field">
          1. Secret key
          <span className="field__hint">
            Stripe → Developers → API keys. Start with a test key (sk_test_).
            Blank keeps the one saved.
          </span>
          <input
            autoComplete="off"
            className="input input-primary"
            name="stripeKey"
            placeholder={
              fields.key.hint ? `Keep ${fields.key.hint}` : "sk_test_…"
            }
            type="password"
          />
        </label>
        <label className="checkbox-primary">
          <input name="live" type="checkbox" />
          Live: real charges. Tick this only to save a live key.
        </label>
        <div className="actions actions--end">
          <Button type="submit" variant="primary">
            Save key
          </Button>
        </div>

        <fieldset className="setting__group">
          <legend className="setting__legend">2. Webhook</legend>
          <p className="hint">
            Stripe tells the app when a plan starts, changes or ends, at{" "}
            <code className="setting__code">{endpoint}</code>. Connect makes it
            in Stripe and keeps its secret.
          </p>
          <div className="actions actions--end">
            <Button
              disabled={!hasKey}
              onClick={() => run(checkStripe)}
              variant="teritiary"
            >
              Check the key
            </Button>
            <Button
              disabled={!hasKey}
              onClick={() => run(connectStripeWebhook)}
              variant="primary"
            >
              {fields.webhook.hint ? "Connect again" : "Connect webhook"}
            </Button>
          </div>
          <label className="field">
            Or paste a webhook signing secret
            <input
              autoComplete="off"
              className="input input-primary"
              name="webhookSecret"
              placeholder="whsec_…"
              type="password"
            />
          </label>
        </fieldset>
      </form>
    </Card>
  );
}
