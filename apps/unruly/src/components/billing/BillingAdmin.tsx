"use client";
import { useState, useTransition } from "react";
import {
  type BillingResult,
  openBillingPortal,
  startTeamPlan,
  syncSeatsNow,
} from "@/app/billing-actions";
import { Button } from "@/components/kit/Button";
import { INTERVAL_WORD, money, type Pricing } from "@/lib/pricing";
import type { FieldState } from "@/lib/settings";
import { PricingEditor } from "./PricingEditor";
import { StripeSettings } from "./StripeSettings";
import "../Pages.css";
import "../feed/Feed.css";

/**
 * Billing: the Team plan's state and seats, the button to start it or to
 * open Stripe's own billing page, Stripe's set-up, and every word and
 * number of the plans and the Pricing page.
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

function Fact({ label, value }: { label: string; value: string | null }) {
  return value ? (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  ) : null;
}

function PlanState({
  paid,
  pricing,
  sub,
  used,
}: {
  paid: boolean;
  pricing: Pricing;
  sub: Sub | null;
  used: number;
}) {
  const { team } = pricing;
  const cash = (cents: number) => money(cents, team.currency);
  if (!sub) {
    return (
      <p className="hint">
        No plan yet. {team.name} is {cash(team.seatCents)} {team.unit},{" "}
        {INTERVAL_WORD[team.interval]}
        {team.trialDays ? `, after a ${team.trialDays}-day free trial` : ""}.{" "}
        {used} {used === 1 ? "person has" : "people have"} an account now.
      </p>
    );
  }
  const price = sub.seatCents ?? team.seatCents;
  return (
    <dl className="billing__facts">
      <dt>Status</dt>
      <dd>
        <span className={`stamp ${paid ? "stamp--good" : "stamp--warn"}`}>
          {STATUS[sub.status] ?? sub.status}
        </span>
      </dd>
      <Fact label="Seats" value={`${sub.seats} paid · ${used} in use`} />
      <Fact
        label={`Each ${team.interval}`}
        value={`${cash(price * sub.seats)} (${cash(price)} × ${sub.seats})`}
      />
      <Fact
        label="Trial ends"
        value={sub.status === "trialing" ? day(sub.trialEnd) : null}
      />
      <Fact label="Ends" value={sub.cancelAt ? day(sub.cancelAt) : null} />
      <Fact
        label="Next bill"
        value={sub.cancelAt ? null : day(sub.periodEnd)}
      />
    </dl>
  );
}

export function BillingAdmin({
  endpoint,
  fields,
  live,
  on,
  paid,
  pricing,
  started,
  sub,
  used,
}: {
  endpoint: string;
  fields: { key: FieldState; webhook: FieldState };
  live: boolean;
  on: boolean;
  paid: boolean;
  pricing: Pricing;
  started: boolean;
  sub: Sub | null;
  used: number;
}) {
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, start] = useTransition();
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
  const startLabel = team.trialDays
    ? `Start the ${team.trialDays}-day free trial`
    : `Start ${team.name}`;
  return (
    <main className="screen">
      <div className="screen__head">
        <h1 className="title">Billing</h1>
        <p className="lede">
          {team.name}: {money(team.seatCents, team.currency)} {team.unit},{" "}
          {INTERVAL_WORD[team.interval]}. Seats follow the people with accounts.
        </p>
        <p className="hint">
          {on
            ? `Stripe is set up, in ${live ? "live mode: real charges" : "test mode"}.`
            : "Billing is off until a Stripe key is saved below. Nothing is limited until then."}
        </p>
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
      {note ? (
        <p className="notice" role="status">
          {note}
        </p>
      ) : null}
      <section aria-label="Plan" className="panel">
        <h2 className="heading">Plan</h2>
        <PlanState paid={paid} pricing={pricing} sub={sub} used={used} />
        <div className="actions actions--end">
          {sub && paid && sub.seats !== Math.max(used, team.minSeats) ? (
            <Button
              disabled={busy}
              onClick={() => run(syncSeatsNow)}
              variant="teritiary"
            >
              Match seats to people
            </Button>
          ) : null}
          {sub ? (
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
              {startLabel}
            </Button>
          )}
        </div>
      </section>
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
