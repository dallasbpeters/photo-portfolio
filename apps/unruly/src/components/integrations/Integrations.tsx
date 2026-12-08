"use client";
import { useRouter } from "next/navigation";
import { type ReactNode, useId, useState, useTransition } from "react";
import {
  changeIntegration,
  connectIntegration,
  type IntegrationResult,
  type IntegrationScope,
  removeIntegration,
  testIntegration,
} from "@/app/integration-actions";
import { CopyField } from "@/components/feed/CopyField";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";
import { HOOK_EVENT_KEYS, HOOK_EVENTS } from "@/lib/hookEvents";
import { CATALOG, type Integration } from "./catalog";
import { type SlackApp, SlackAppForm } from "./SlackConnect";
import "../Pages.css";
import "../feed/Feed.css";
import "./Integrations.css";

/**
 * An Integrations page: a card per owner (a person's own, their team's, or
 * the site's), a row per tool. Each row says what it does, has one button
 * at its right, lists what is connected for that owner, and opens its
 * setup in place. A Slack or Teams channel gets a hello when connected, so
 * a wrong address shows at once.
 */

export interface Connected {
  active: boolean;
  events: string[];
  id: string;
  kind: string;
  lastAt: string | null;
  lastResult: string | null;
  name: string | null;
  url: string;
}

const CONNECTED = "connected:";

type Run = (job: () => Promise<IntegrationResult>) => void;

const when = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        month: "short",
      }).format(new Date(iso))
    : null;

function Events({
  chosen,
  onChange,
}: {
  chosen: string[];
  onChange: (events: string[]) => void;
}) {
  return (
    <div className="topics">
      {HOOK_EVENT_KEYS.map((event) => (
        <label className="checkbox-primary" key={event}>
          <input
            checked={chosen.includes(event)}
            onChange={(e) =>
              onChange(
                e.target.checked
                  ? [...chosen, event]
                  : chosen.filter((c) => c !== event)
              )
            }
            type="checkbox"
          />
          {HOOK_EVENTS[event]}
        </label>
      ))}
    </div>
  );
}

function ConnectedRow({ item, run }: { item: Connected; run: Run }) {
  const [editing, setEditing] = useState(false);
  const failing = item.lastResult && !item.lastResult.startsWith("2");
  const last = when(item.lastAt);
  return (
    <li className="integration__item">
      <div className="integration__head">
        <strong>{item.name || item.url}</strong>
        <span className={`stamp ${item.active ? "stamp--good" : ""}`}>
          {item.active ? "On" : "Off"}
        </span>
      </div>
      <p className="hint">
        {item.name ? `${item.url} · ` : ""}
        {item.events.length} {item.events.length === 1 ? "update" : "updates"}
        {last ? ` · last sent ${last}` : ""}
      </p>
      {failing ? (
        <Alert
          title={`The last message didn't arrive (${item.lastResult}).`}
          variant="danger"
        />
      ) : null}
      {editing ? (
        <Events
          chosen={item.events}
          onChange={(events) =>
            run(() => changeIntegration(item.id, { events }))
          }
        />
      ) : null}
      <div className="actions">
        <Button
          onClick={() => run(() => testIntegration(item.id))}
          size="small"
          variant="teritiary"
        >
          Send a test
        </Button>
        <Button
          onClick={() => setEditing((e) => !e)}
          size="small"
          variant="teritiary"
        >
          {editing ? "Done" : "Choose updates"}
        </Button>
        <Button
          onClick={() =>
            run(() => changeIntegration(item.id, { active: !item.active }))
          }
          size="small"
          variant="teritiary"
        >
          {item.active ? "Turn off" : "Turn on"}
        </Button>
        <Button
          onClick={() => run(() => removeIntegration(item.id))}
          size="small"
          variant="danger"
        >
          Remove
        </Button>
      </div>
    </li>
  );
}

function ConnectForm({
  integration,
  onDone,
  run,
  scope,
}: {
  integration: Integration;
  onDone: () => void;
  run: Run;
  scope: IntegrationScope;
}) {
  const addressId = useId();
  const nameId = useId();
  const [address, setAddress] = useState("");
  const [name, setName] = useState("");
  const [events, setEvents] = useState<string[]>(integration.defaults);
  return (
    <form
      className="setting__group"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const result = await connectIntegration({
            address,
            events,
            kind: integration.kind,
            name,
            scope,
          });
          if (!result.error) {
            onDone();
          }
          return result;
        });
      }}
    >
      <ol className="orderedList-primary">
        {integration.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <Button
        href={integration.help.url}
        rel="noopener"
        target="_blank"
        variant="teritiary"
      >
        {integration.help.label} ↗
      </Button>
      <div className="field">
        <label htmlFor={addressId}>{integration.addressLabel}</label>
        <input
          autoComplete="off"
          className="input input-primary"
          id={addressId}
          onChange={(e) => setAddress(e.target.value)}
          placeholder={integration.placeholder}
          required
          spellCheck={false}
          value={address}
        />
      </div>
      <div className="field">
        <label htmlFor={nameId}>Name it (optional)</label>
        <input
          className="input input-primary"
          id={nameId}
          onChange={(e) => setName(e.target.value)}
          placeholder={integration.nameHint}
          value={name}
        />
      </div>
      <div className="field">
        <span>Send these updates</span>
        <Events chosen={events} onChange={setEvents} />
      </div>
      <div className="actions actions--end">
        <Button onClick={onDone} variant="teritiary">
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          Connect {integration.name}
        </Button>
      </div>
    </form>
  );
}

/** The row's one button, at its right: what connecting this tool takes. */
function RowAction({
  connected,
  open,
  scope,
  setOpen,
  slack,
}: {
  connected: number;
  open: Open;
  scope: IntegrationScope;
  setOpen: (next: Open) => void;
  slack?: SlackApp;
}) {
  if (slack?.ready) {
    return (
      <Button href={`/api/slack/install?scope=${scope}`} variant="teritiary">
        Add to Slack
      </Button>
    );
  }
  // The team's owner sets up the team's own Slack app; anyone else pastes
  // an address until it is set up.
  const want: Open = slack && scope === "team" ? "setup" : "connect";
  if (open === want) {
    return null;
  }
  let label = connected ? "Connect another" : "Connect";
  if (want === "setup") {
    label = "Set up Slack";
  }
  return (
    <Button onClick={() => setOpen(want)} variant="teritiary">
      {label}
    </Button>
  );
}

type Open = "connect" | "setup" | null;

/**
 * One tool, as a row: its name and what it does, its one button at the
 * right, what is connected under it, and its setup opening in place when
 * the button is pressed.
 */
function IntegrationRow({
  connected,
  integration,
  run,
  scope,
  slack,
}: {
  connected: Connected[];
  integration: Integration;
  run: Run;
  scope: IntegrationScope;
  /** Slack's row: Add to Slack once its app is set up. */
  slack?: SlackApp;
}) {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  return (
    <li className="integration">
      <div className="integration__row">
        <div className="integration__about">
          <strong className="integration__name">{integration.name}</strong>
          <p className="hint">{integration.blurb}</p>
        </div>
        <RowAction
          connected={connected.length}
          open={open}
          scope={scope}
          setOpen={setOpen}
          slack={slack}
        />
      </div>
      {connected.length ? (
        <ul className="integration__list">
          {connected.map((item) => (
            <ConnectedRow item={item} key={item.id} run={run} />
          ))}
        </ul>
      ) : null}
      {open === "setup" && slack ? (
        <SlackAppForm app={slack} onDone={close} run={run} />
      ) : null}
      {open === "connect" ? (
        <ConnectForm
          integration={integration}
          onDone={close}
          run={run}
          scope={scope}
        />
      ) : null}
      {slack && open === null ? (
        <div className="integration__more">
          <button
            className="integration__link"
            onClick={() => setOpen("connect")}
            type="button"
          >
            Paste a webhook address instead
          </button>
          {scope === "team" && slack.ready ? (
            <button
              className="integration__link"
              onClick={() => setOpen("setup")}
              type="button"
            >
              Change the team's Slack app
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/** One owner's integrations: a heading, and a row per tool. */
export interface Section {
  connected: Connected[];
  hint: string;
  scope: IntegrationScope;
  title: string;
}

function SectionCard({
  run,
  section,
  slack,
}: {
  run: Run;
  section: Section;
  slack: SlackApp;
}) {
  // Add to Slack once the team has its own Slack app. Until then the owner
  // can set it up from the team's row; a member pastes an address.
  const slackFor = slack.ready || section.scope === "team" ? slack : undefined;
  return (
    <Card className="integrations" title={section.title}>
      <p className="hint">{section.hint}</p>
      <ul className="integrations__list">
        {CATALOG.map((integration) => (
          <IntegrationRow
            connected={section.connected.filter(
              (c) => c.kind === integration.kind
            )}
            integration={integration}
            key={integration.kind}
            run={run}
            scope={section.scope}
            slack={integration.kind === "slack" ? slackFor : undefined}
          />
        ))}
      </ul>
    </Card>
  );
}

export function Integrations({
  before,
  lede,
  sections,
  slack,
  slackResult,
}: {
  /** Shown above the sections: the Claude connector, on a person's page. */
  before?: ReactNode;
  lede: string;
  sections: Section[];
  slack: SlackApp;
  /** How Add to Slack went: "connected:#channel", or what went wrong. */
  slackResult: string | null;
}) {
  const slackChannel = slackResult?.startsWith(CONNECTED)
    ? slackResult.slice(CONNECTED.length)
    : null;
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [, start] = useTransition();
  const run: Run = (job) =>
    start(async () => {
      const result = await job();
      setError(result.error);
      setSecret(result.secret ?? null);
      router.refresh();
    });
  return (
    <main className="screen screen--form">
      <div className="screen__head">
        <h1 className="title">Integrations</h1>
        <p className="lede">{lede}</p>
      </div>
      {slackChannel ? (
        <Alert
          title={`Slack is connected to ${slackChannel}. A test message is there now.`}
          variant="primary"
        />
      ) : null}
      {slackResult && !slackChannel ? (
        <Alert title={slackResult} variant="danger" />
      ) : null}
      {error ? <Alert title={error} variant="danger" /> : null}
      {secret ? (
        <Alert
          title="Copy the signing secret now. It won't be shown again."
          variant="primary"
        >
          Your tool can use it to check each message came from Unruly Authors.
          <CopyField label="Signing secret" value={secret} />
        </Alert>
      ) : null}
      {before}
      {sections.map((section) => (
        <SectionCard
          key={section.scope}
          run={run}
          section={section}
          slack={slack}
        />
      ))}
    </main>
  );
}
