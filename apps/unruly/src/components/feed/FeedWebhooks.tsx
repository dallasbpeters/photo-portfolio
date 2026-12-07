"use client";
import { type FormEvent, useState, useTransition } from "react";
import {
  addWebhook,
  clearPushedStories,
  type FeedResult,
  makeInboundSecret,
  pingWebhook,
  removeWebhook,
  setWebhook,
} from "@/app/feed-actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { HOOK_EVENT_KEYS, HOOK_EVENTS } from "@/lib/hookEvents";
import type { FieldState } from "@/lib/settings";

/**
 * Both directions of webhook. In: the address other systems push stories
 * to, and its secret. Out: the addresses the app tells when something
 * happens, each with the events it wants and its own signing secret.
 * A secret shows once, when it is made.
 */

export interface HookRow {
  active: boolean;
  events: string[];
  id: string;
  lastAt: string | null;
  lastResult: string | null;
  url: string;
}

const when = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        month: "short",
      }).format(new Date(iso))
    : "never";

type Run = (job: () => Promise<FeedResult>) => void;

/** A secret, shown this once, with a button to copy it. */
function NewSecret({ secret }: { secret: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Alert
      title="Copy this secret now. It won't be shown again."
      variant="primary"
    >
      <code className="setting__code">{secret}</code>
      <Button
        onClick={() =>
          navigator.clipboard
            .writeText(secret)
            .then(() => setCopied(true))
            .catch(() => setCopied(false))
        }
        size="small"
        variant="teritiary"
      >
        {copied ? "Copied" : "Copy"}
      </Button>
    </Alert>
  );
}

export function InboundHook({
  endpoint,
  pushed,
  run,
  secret,
  state,
}: {
  endpoint: string;
  pushed: { count: number; last: string | null };
  run: Run;
  secret: string | null;
  state: FieldState;
}) {
  return (
    <section aria-label="Incoming webhook" className="panel">
      <h2 className="heading">Stories pushed in</h2>
      <p className="hint">
        Another system can POST stories here as JSON, with the secret as a
        bearer token. {pushed.count} kept · last one {when(pushed.last)}.
      </p>
      <label className="field">
        Address
        <input
          className="input input-primary"
          readOnly
          spellCheck={false}
          value={endpoint}
        />
      </label>
      <p className="hint">
        Secret:{" "}
        {state.hint
          ? `${state.hint} (${state.from === "env" ? "from Vercel" : "set here"})`
          : "not made yet"}
      </p>
      {secret ? <NewSecret secret={secret} /> : null}
      <pre className="setting__example">{`curl -X POST ${endpoint} \\
  -H "Authorization: Bearer $SECRET" \\
  -H "Content-Type: application/json" \\
  -d '{"stories":[{"id":"s1","title":"…","summary":"…","url":"https://…"}]}'`}</pre>
      <div className="actions actions--end">
        {pushed.count ? (
          <Button onClick={() => run(clearPushedStories)} variant="teritiary">
            Clear {pushed.count} pushed stories
          </Button>
        ) : null}
        <Button onClick={() => run(makeInboundSecret)} variant="primary">
          {state.hint ? "Make a new secret" : "Make the secret"}
        </Button>
      </div>
    </section>
  );
}

function Events({
  chosen,
  name,
  onChange,
}: {
  chosen: string[];
  name: string;
  onChange?: (events: string[]) => void;
}) {
  return (
    <div className="topics">
      {HOOK_EVENT_KEYS.map((event) => (
        <label className="topic" key={event}>
          <input
            defaultChecked={chosen.includes(event)}
            name={name}
            onChange={(e) =>
              onChange?.(
                e.target.checked
                  ? [...chosen, event]
                  : chosen.filter((c) => c !== event)
              )
            }
            type="checkbox"
            value={event}
          />
          {HOOK_EVENTS[event]}
        </label>
      ))}
    </div>
  );
}

function HookItem({ hook, run }: { hook: HookRow; run: Run }) {
  const failing = hook.lastResult && !hook.lastResult.startsWith("2");
  return (
    <li className="setting__hook">
      <div className="setting__hook-head">
        <code className="setting__code">{hook.url}</code>
        <span className={`stamp ${hook.active ? "stamp--good" : ""}`}>
          {hook.active ? "On" : "Off"}
        </span>
        {failing ? (
          <span className="stamp stamp--warn">Last: {hook.lastResult}</span>
        ) : null}
      </div>
      <p className="hint">
        Last sent {when(hook.lastAt)}
        {hook.lastResult && !failing ? ` · answered ${hook.lastResult}` : ""}
      </p>
      <Events
        chosen={hook.events}
        name={`events-${hook.id}`}
        onChange={(events) => run(() => setWebhook(hook.id, { events }))}
      />
      <div className="actions actions--end">
        <Button
          onClick={() => run(() => pingWebhook(hook.id))}
          size="small"
          variant="teritiary"
        >
          Send a test
        </Button>
        <Button
          onClick={() =>
            run(() => setWebhook(hook.id, { active: !hook.active }))
          }
          size="small"
          variant="teritiary"
        >
          {hook.active ? "Turn off" : "Turn on"}
        </Button>
        <Button
          onClick={() => run(() => removeWebhook(hook.id))}
          size="small"
          variant="danger"
        >
          Delete
        </Button>
      </div>
    </li>
  );
}

export function OutgoingHooks({
  hooks,
  run,
  secret,
}: {
  hooks: HookRow[];
  run: Run;
  secret: string | null;
}) {
  const [, start] = useTransition();
  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    start(() =>
      run(async () => {
        const result = await addWebhook(
          String(data.get("url") ?? ""),
          data.getAll("events").map(String)
        );
        if (!result.error) {
          form.reset();
        }
        return result;
      })
    );
  };
  return (
    <section aria-label="Outgoing webhooks" className="panel">
      <h2 className="heading">Webhooks the app sends</h2>
      <p className="hint">
        A POST for each event chosen, signed: X-Unruly-Signature is sha256= and
        the HMAC-SHA256 of the body, made with the webhook's secret.
      </p>
      {hooks.length ? (
        <ul className="setting__hooks">
          {hooks.map((hook) => (
            <HookItem hook={hook} key={hook.id} run={run} />
          ))}
        </ul>
      ) : null}
      {secret ? <NewSecret secret={secret} /> : null}
      <form
        aria-label="Add a webhook"
        className="setting__group"
        onSubmit={add}
      >
        <label className="field">
          Address
          <input
            className="input input-primary"
            name="url"
            placeholder="https://…"
            required
            type="url"
          />
        </label>
        <Events chosen={[]} name="events" />
        <div className="actions actions--end">
          <Button type="submit" variant="primary">
            Add webhook
          </Button>
        </div>
      </form>
    </section>
  );
}
