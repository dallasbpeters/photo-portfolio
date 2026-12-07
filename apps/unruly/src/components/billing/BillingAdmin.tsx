"use client";
import { type FormEvent, useState, useTransition } from "react";
import {
  type BillingResult,
  openBillingPortal,
  saveBilling,
  startTeamPlan,
  syncSeatsNow,
} from "@/app/billing-actions";
import { Button } from "@/components/kit/Button";
import { money, PLANS, TRIAL_DAYS } from "@/lib/plans";
import type { FieldState } from "@/lib/settings";
import "../Pages.css";
import "../feed/Feed.css";

/**
 * Billing: the Team plan's state and seats, the button to start it or to
 * open Stripe's own billing page, and the price and Stripe keys.
 */

interface Sub {
  cancelAt: string | null;
  periodEnd: string | null;
  seatCents: number | null;
  seats: number;
  status: string;
  trialEnd: string | null;
}

const STATUS: Record<string, string> = {
  active: "Active",
  canceled: "Cancelled",
  incomplete: "Waiting for payment",
  past_due: "Payment failed",
  trialing: "Free trial",
  unpaid: "Unpaid",
};

const day = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(iso))
    : "";

function PlanState({
  paid,
  seatCents,
  sub,
  used,
}: {
  paid: boolean;
  seatCents: number;
  sub: Sub | null;
  used: number;
}) {
  if (!sub) {
    return (
      <p className="hint">
        No plan yet. {PLANS.team.name} is {money(seatCents)} per author a month,
        after a {TRIAL_DAYS}-day free trial. {used}{" "}
        {used === 1 ? "person has" : "people have"} an account now.
      </p>
    );
  }
  const price = sub.seatCents ?? seatCents;
  return (
    <dl className="billing__facts">
      <dt>Status</dt>
      <dd>
        <span className={`stamp ${paid ? "stamp--good" : "stamp--warn"}`}>
          {STATUS[sub.status] ?? sub.status}
        </span>
      </dd>
      <dt>Seats</dt>
      <dd>
        {sub.seats} paid · {used} in use
      </dd>
      <dt>Each month</dt>
      <dd>
        {money(price * sub.seats)} ({money(price)} × {sub.seats})
      </dd>
      {sub.trialEnd && sub.status === "trialing" ? (
        <>
          <dt>Trial ends</dt>
          <dd>{day(sub.trialEnd)}</dd>
        </>
      ) : null}
      {sub.cancelAt ? (
        <>
          <dt>Ends</dt>
          <dd>{day(sub.cancelAt)}</dd>
        </>
      ) : null}
      {sub.periodEnd && !sub.cancelAt ? (
        <>
          <dt>Next bill</dt>
          <dd>{day(sub.periodEnd)}</dd>
        </>
      ) : null}
    </dl>
  );
}

function StripeSettings({
  endpoint,
  fields,
  run,
  seatCents,
}: {
  endpoint: string;
  fields: { key: FieldState; webhook: FieldState };
  run: (job: () => Promise<BillingResult>) => void;
  seatCents: number;
}) {
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const form = event.currentTarget;
    run(async () => {
      const result = await saveBilling({
        live: data.get("live") === "on",
        price: String(data.get("price") ?? ""),
        stripeKey: String(data.get("stripeKey") ?? ""),
        webhookSecret: String(data.get("webhookSecret") ?? ""),
      });
      if (!result.error) {
        form.reset();
      }
      return result;
    });
  };
  const kept = (state: FieldState) =>
    state.hint ? `Leave blank to keep ${state.hint}` : "";
  return (
    <form aria-label="Stripe settings" className="panel" onSubmit={save}>
      <h2 className="heading">Price and Stripe</h2>
      <label className="field">
        {PLANS.team.name} price per author, a month (USD)
        <span className="field__hint">
          For new plans. A plan already started keeps its price.
        </span>
        <input
          className="input input-primary billing__price"
          inputMode="decimal"
          name="price"
          placeholder={(seatCents / 100).toString()}
        />
      </label>
      <label className="field">
        Stripe secret key
        <span className="field__hint">
          From Stripe → Developers → API keys. Use a test key (sk_test_) to try
          it.
        </span>
        <input
          autoComplete="off"
          className="input input-primary"
          name="stripeKey"
          placeholder={kept(fields.key) || "sk_test_…"}
          type="password"
        />
      </label>
      <label className="topic">
        <input name="live" type="checkbox" />
        Live: real charges. Tick this only with a live key.
      </label>
      <label className="field">
        Stripe webhook signing secret
        <span className="field__hint">
          In Stripe → Developers → Webhooks, add {endpoint} with the events
          checkout.session.completed and customer.subscription.created, .updated
          and .deleted. Then paste its signing secret here.
        </span>
        <input
          autoComplete="off"
          className="input input-primary"
          name="webhookSecret"
          placeholder={kept(fields.webhook) || "whsec_…"}
          type="password"
        />
      </label>
      <div className="actions actions--end">
        <Button type="submit" variant="primary">
          Save
        </Button>
      </div>
    </form>
  );
}

export function BillingAdmin({
  endpoint,
  fields,
  live,
  on,
  paid,
  seatCents,
  started,
  sub,
  used,
}: {
  endpoint: string;
  fields: { key: FieldState; webhook: FieldState };
  live: boolean;
  on: boolean;
  paid: boolean;
  seatCents: number;
  started: boolean;
  sub: Sub | null;
  used: number;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const run = (job: () => Promise<BillingResult>) =>
    start(async () => {
      const result = await job();
      setError(result.error);
      if (result.url) {
        window.location.assign(result.url);
      }
    });
  return (
    <main className="screen">
      <div className="screen__head">
        <h1 className="title">Billing</h1>
        <p className="lede">
          {PLANS.team.name}: {money(seatCents)} per author, a month. Seats
          follow the people with accounts.
        </p>
        {on ? (
          <p className="hint">
            Stripe is set up, in{" "}
            {live ? "live mode: real charges" : "test mode"}.
          </p>
        ) : (
          <p className="hint">
            Billing is off until a Stripe key is saved below. Nothing is limited
            until then.
          </p>
        )}
      </div>
      {started && !paid ? (
        <p className="notice" role="status">
          Stripe has the payment. The plan shows here once Stripe confirms it,
          usually within a minute.
        </p>
      ) : null}
      {error ? (
        <p className="notice admin__error" role="alert">
          {error}
        </p>
      ) : null}
      <section aria-label="Plan" className="panel">
        <h2 className="heading">Plan</h2>
        <PlanState paid={paid} seatCents={seatCents} sub={sub} used={used} />
        <div className="actions actions--end">
          {sub && paid && sub.seats !== Math.max(used, 1) ? (
            <Button
              disabled={busy}
              onClick={() => run(syncSeatsNow)}
              variant="teritiary"
            >
              Match seats to people
            </Button>
          ) : null}
          {sub?.status && sub.status !== "none" ? (
            <Button
              disabled={busy || !on}
              onClick={() => run(openBillingPortal)}
              variant="teritiary"
            >
              Card, invoices and cancel
            </Button>
          ) : null}
          {paid ? null : (
            <Button
              disabled={busy || !on}
              onClick={() => run(startTeamPlan)}
              variant="primary"
            >
              Start {TRIAL_DAYS}-day free trial
            </Button>
          )}
        </div>
      </section>
      <StripeSettings
        endpoint={endpoint}
        fields={fields}
        run={run}
        seatCents={seatCents}
      />
    </main>
  );
}
