"use client";
import { useState, useTransition } from "react";
import type { BillingResult } from "@/app/billing-actions";
import { INTERVAL_WORD, money, type Pricing } from "@/lib/pricing";
import type { FieldState } from "@/lib/settings";
import { PricingEditor } from "./PricingEditor";
import { StripeSettings } from "./StripeSettings";
import "../Pages.css";
import "../feed/Feed.css";
import { Alert } from "@/components/kit/Alert";

/**
 * Billing, for admins: Stripe's set-up, and every word and number of the
 * plans and the Pricing page. Each team's own plan, its seats and its card
 * are its owner's, on the Team page (TeamPlan).
 */

export function BillingAdmin({
  endpoint,
  fields,
  live,
  on,
  pricing,
}: {
  endpoint: string;
  fields: { key: FieldState; webhook: FieldState };
  live: boolean;
  on: boolean;
  pricing: Pricing;
}) {
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [, start] = useTransition();
  const run = (job: () => Promise<BillingResult>) =>
    start(async () => {
      const result = await job();
      setError(result.error);
      setNote(result.note ?? null);
      if (result.url) {
        window.location.assign(result.url);
      }
    });
  const { team } = pricing;
  return (
    <main className="screen screen--form">
      <div className="screen__head">
        <h1 className="title">Billing</h1>
        <p className="lede">
          {team.name}: {money(team.seatCents, team.currency)} {team.unit},{" "}
          {INTERVAL_WORD[team.interval]}. Each team's owner pays for its seats.
        </p>
        <p className="hint">
          {on
            ? `Stripe is set up, in ${live ? "live mode: real charges" : "test mode"}.`
            : "Billing is off until a Stripe key is saved below. Teams are free until then."}
        </p>
      </div>
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {note ? <Alert variant="primary">{note}</Alert> : null}
      <StripeSettings
        endpoint={endpoint}
        fields={fields}
        live={live}
        run={run}
      />
      <PricingEditor initial={pricing} run={run} />
    </main>
  );
}
