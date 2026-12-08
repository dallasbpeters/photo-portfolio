"use client";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { type FormEvent, type ReactNode, useState, useTransition } from "react";
import {
  joinTeam,
  payForTeam,
  startTeam,
  type TeamResult,
} from "@/app/team-actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { LoginBackdrop } from "@/components/LoginBackdrop";
import { authClient } from "@/lib/auth-client";
import { INTERVAL_WORD, money, type Pricing } from "@/lib/pricing";
import "../SignIn.css";
import "./Team.css";

/**
 * The way in for someone signed in without an open team: start one (and
 * pay), or join one with the code from an invite. On a team that isn't paid
 * for yet, the owner pays here and a member is told who to ask.
 */

export type StartState =
  | { kind: "none" }
  | { kind: "unpaid"; started: boolean; team: string }
  | { kind: "waiting"; owner: string; team: string };

type Plan = Pricing["team"];

const priceLine = (plan: Plan) =>
  `${plan.name}: ${money(plan.seatCents, plan.currency)} ${plan.unit}, ${INTERVAL_WORD[plan.interval]}${plan.trialDays ? `, after a ${plan.trialDays}-day free trial` : ""}.`;

function SignOut() {
  const router = useRouter();
  return (
    <Button
      onClick={async () => {
        await authClient.signOut();
        posthog.reset();
        router.replace("/sign-in");
        router.refresh();
      }}
      variant="teritiary"
    >
      Sign out
    </Button>
  );
}

function NewTeam({
  billing,
  busy,
  run,
}: {
  billing: Plan | null;
  busy: boolean;
  run: (job: () => Promise<TeamResult>) => void;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("team") ?? "");
    run(() => startTeam(name));
  };
  return (
    <form className="start__part" onSubmit={submit}>
      <h2 className="start__title">Start a team</h2>
      <p className="hint">
        You own it: you invite the people who write with you, and set the team's
        integrations.
        {billing ? ` ${priceLine(billing)}` : ""}
      </p>
      <label className="field">
        Team name
        <input
          autoComplete="organization"
          className="input input-primary"
          name="team"
          required
        />
      </label>
      <Button disabled={busy} type="submit" variant="primary">
        {billing ? "Start the team and pay" : "Start the team"}
      </Button>
    </form>
  );
}

function JoinTeam({
  busy,
  code,
  run,
}: {
  busy: boolean;
  code: string;
  run: (job: () => Promise<TeamResult>) => void;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = String(new FormData(event.currentTarget).get("code") ?? "");
    run(() => joinTeam(typed));
  };
  return (
    <form className="start__part" onSubmit={submit}>
      <h2 className="start__title">Join a team</h2>
      <p className="hint">
        Have an invite? Enter the sign-up code from the email.
      </p>
      <label className="field">
        Sign-up code
        <input
          autoCapitalize="characters"
          autoComplete="one-time-code"
          className="input input-primary start__code"
          defaultValue={code}
          name="code"
          required
          spellCheck={false}
        />
      </label>
      <Button disabled={busy} type="submit" variant="secondary">
        Join the team
      </Button>
    </form>
  );
}

export function StartTeam({
  billing,
  code,
  logo,
  state,
}: {
  billing: Plan | null;
  code: string;
  logo: ReactNode;
  state: StartState;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const run = (job: () => Promise<TeamResult>) =>
    start(async () => {
      const result = await job();
      setError(result.error);
      if (result.url) {
        window.location.assign(result.url);
        return;
      }
      if (!result.error) {
        router.replace("/wire");
        router.refresh();
      }
    });
  return (
    <main className="sign-in">
      <div className="sign-in__card">
        {logo}
        {state.kind === "none" ? (
          <>
            <h1 className="heading">Your team</h1>
            {code ? <JoinTeam busy={busy} code={code} run={run} /> : null}
            <NewTeam billing={billing} busy={busy} run={run} />
            {code ? null : <JoinTeam busy={busy} code="" run={run} />}
          </>
        ) : null}
        {state.kind === "unpaid" ? (
          <>
            <h1 className="heading">{state.team}</h1>
            {state.started ? (
              <Alert variant="primary">
                Stripe has the payment. The team opens once Stripe confirms it,
                usually within a minute. Reload this page to check.
              </Alert>
            ) : (
              <p className="hint">
                {billing ? priceLine(billing) : ""} Pay to open the team and
                invite people.
              </p>
            )}
            <Button
              disabled={busy}
              onClick={() => run(payForTeam)}
              variant="primary"
            >
              {state.started ? "Pay again" : "Pay and open the team"}
            </Button>
          </>
        ) : null}
        {state.kind === "waiting" ? (
          <>
            <h1 className="heading">{state.team}</h1>
            <p className="hint">
              The team's plan isn't active yet. Ask {state.owner} to start it.
            </p>
          </>
        ) : null}
        {error ? <Alert variant="danger">{error}</Alert> : null}
        <SignOut />
      </div>
      <div className="sign-in__art">
        <LoginBackdrop />
      </div>
    </main>
  );
}
