"use client";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import {
  cancelInvite,
  inviteMember,
  removeMember,
  renameTeam,
  resendInvite,
  type TeamResult,
} from "@/app/team-actions";
import { type Sub, TeamPlan } from "@/components/billing/TeamPlan";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";
import type { Pricing } from "@/lib/pricing";
import "../Pages.css";
import "../feed/Feed.css";
import "./Team.css";

/**
 * The Team page, for its owner: the plan, the members (each can be taken
 * off the team), the invites still open (sent again, or cancelled), and a
 * form to invite someone by email. An invite emails a sign-up code.
 */

export interface Member {
  banned: boolean;
  drafts: number;
  email: string;
  id: string;
  name: string;
}

export interface OpenInvite {
  code: string;
  email: string;
  expired: boolean;
  expiresAt: string;
  id: string;
  name: string;
}

type Run = (job: () => Promise<TeamResult>) => void;

const day = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(
    new Date(iso)
  );

function Members({
  meId,
  members,
  run,
}: {
  meId: string;
  members: Member[];
  run: Run;
}) {
  return (
    <Card title={`Members (${members.length})`}>
      <ul className="team__list">
        {members.map((m) => (
          <li className="team__row" key={m.id}>
            <span className="team__who">
              <strong>{m.name}</strong>
              <span className="hint">
                {m.email} · {m.drafts} {m.drafts === 1 ? "post" : "posts"}
                {m.banned ? " · blocked" : ""}
              </span>
            </span>
            {m.id === meId ? (
              <span className="stamp stamp--good">Owner</span>
            ) : (
              <Button
                onClick={() => run(() => removeMember(m.id))}
                size="small"
                variant="danger"
              >
                Take off the team
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Invites({ invites, run }: { invites: OpenInvite[]; run: Run }) {
  if (!invites.length) {
    return null;
  }
  return (
    <Card title="Invites waiting">
      <ul className="team__list">
        {invites.map((i) => (
          <li className="team__row" key={i.id}>
            <span className="team__who">
              <strong>{i.name || i.email}</strong>
              <span className="hint">
                {i.name ? `${i.email} · ` : ""}code{" "}
                <span className="team__code">{i.code}</span> ·{" "}
                {i.expired ? "ran out" : `works until ${day(i.expiresAt)}`}
              </span>
            </span>
            <span className="actions">
              <Button
                onClick={() => run(() => resendInvite(i.id))}
                size="small"
                variant="teritiary"
              >
                Send again
              </Button>
              <Button
                onClick={() => run(() => cancelInvite(i.id))}
                size="small"
                variant="danger"
              >
                Cancel
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function InviteForm({ busy, run }: { busy: boolean; run: Run }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    run(async () => {
      const result = await inviteMember({
        email: String(data.get("email") ?? ""),
        name: String(data.get("name") ?? ""),
      });
      if (!result.error) {
        form.reset();
      }
      return result;
    });
  };
  return (
    <Card title="Invite someone">
      <form className="form" onSubmit={submit}>
        <p className="hint">
          They get an email with a sign-up code. Making an account with that
          address and code puts them on the team, and adds a seat.
        </p>
        <label className="field">
          Name
          <input
            autoComplete="off"
            className="input input-primary"
            name="name"
          />
        </label>
        <label className="field">
          Email
          <input
            autoComplete="off"
            className="input input-primary"
            name="email"
            required
            type="email"
          />
        </label>
        <div className="actions actions--end">
          <Button disabled={busy} type="submit" variant="primary">
            Send the invite
          </Button>
        </div>
      </form>
    </Card>
  );
}

function TeamName({
  busy,
  name,
  run,
}: {
  busy: boolean;
  name: string;
  run: Run;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = String(new FormData(event.currentTarget).get("team") ?? "");
    run(() => renameTeam(next));
  };
  return (
    <Card title="Team name">
      <form className="form" onSubmit={submit}>
        <label className="field">
          Name
          <input
            className="input input-primary"
            defaultValue={name}
            name="team"
            required
          />
        </label>
        <div className="actions actions--end">
          <Button disabled={busy} type="submit" variant="teritiary">
            Save
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function TeamAdmin({
  invites,
  meId,
  members,
  name,
  paid,
  pricing,
  sub,
  used,
}: {
  invites: OpenInvite[];
  meId: string;
  members: Member[];
  name: string;
  paid: boolean;
  pricing: Pricing;
  sub: Sub | null;
  used: number;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const run = (job: () => Promise<TeamResult>) =>
    start(async () => {
      const result = await job();
      setError(result.error);
      setNote(result.note ?? null);
      if (result.url) {
        window.location.assign(result.url);
        return;
      }
      router.refresh();
    });
  return (
    <main className="screen screen--form">
      <div className="screen__head">
        <h1 className="title">{name}</h1>
        <p className="lede">
          You own this team. Invite the people who write with you, and set the
          team's integrations on Integrations.
        </p>
      </div>
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {note ? <Alert variant="primary">{note}</Alert> : null}
      <InviteForm busy={busy} run={run} />
      <Invites invites={invites} run={run} />
      <Members meId={meId} members={members} run={run} />
      <TeamPlan
        busy={busy}
        paid={paid}
        pricing={pricing}
        run={run}
        sub={sub}
        used={used}
      />
      <TeamName busy={busy} name={name} run={run} />
    </main>
  );
}
