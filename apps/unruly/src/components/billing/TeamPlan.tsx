"use client";
import {
  type BillingResult,
  openBillingPortal,
  syncSeatsNow,
} from "@/app/billing-actions";
import { Button } from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";
import { money, type Pricing } from "@/lib/pricing";

/**
 * A team's plan, for its owner: its state and seats, and Stripe's own page
 * for the card, invoices and cancelling.
 */

export interface Sub {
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
  sub: Sub;
  used: number;
}) {
  const { team } = pricing;
  const cash = (cents: number) => money(cents, team.currency);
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

export function TeamPlan({
  busy,
  paid,
  pricing,
  run,
  sub,
  used,
}: {
  busy: boolean;
  paid: boolean;
  pricing: Pricing;
  run: (job: () => Promise<BillingResult>) => void;
  /** Null while billing is off, or for a free team: nothing to pay. */
  sub: Sub | null;
  used: number;
}) {
  if (!sub) {
    return (
      <Card title="Plan">
        <p className="hint">
          This team is free: nothing to pay. {used}{" "}
          {used === 1 ? "member" : "members"}.
        </p>
      </Card>
    );
  }
  const seatsDiffer = sub.seats !== Math.max(used, pricing.team.minSeats);
  return (
    <Card title="Plan">
      <PlanState paid={paid} pricing={pricing} sub={sub} used={used} />
      <p className="hint">Seats follow your members, as they join and leave.</p>
      <div className="actions actions--end">
        {paid && seatsDiffer ? (
          <Button
            disabled={busy}
            onClick={() => run(syncSeatsNow)}
            variant="teritiary"
          >
            Match seats to members
          </Button>
        ) : null}
        <Button
          disabled={busy}
          onClick={() => run(openBillingPortal)}
          variant="teritiary"
        >
          Card, invoices and cancel
        </Button>
      </div>
    </Card>
  );
}
