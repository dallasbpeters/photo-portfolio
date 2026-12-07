"use client";
import { useState, useTransition } from "react";
import type { FeedResult } from "@/app/feed-actions";
import type { FieldKey, FieldState } from "@/lib/settings";
import { FeedSource } from "./FeedSource";
import { type HookRow, InboundHook, OutgoingHooks } from "./FeedWebhooks";
import "../Pages.css";
import "./Feed.css";

/**
 * The Feed page: everything about where stories come from, set here rather
 * than in Vercel. A value set in Vercel still works, and says so, until
 * one is set here.
 */
export function FeedAdmin({
  endpoint,
  fields,
  hooks,
  now,
  pushed,
}: {
  endpoint: string;
  fields: Record<FieldKey, FieldState>;
  hooks: HookRow[];
  now: { count: number; error: string | null; from: string };
  pushed: { count: number; last: string | null };
}) {
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState<{
    for: "in" | "out";
    value: string;
  } | null>(null);
  const [busy, start] = useTransition();
  const runFor = (side: "in" | "out") => (job: () => Promise<FeedResult>) =>
    start(async () => {
      const result = await job();
      setError(result.error);
      if (result.secret) {
        setSecret({ for: side, value: result.secret });
      }
    });
  return (
    <main className="screen">
      <div className="screen__head">
        <h1 className="title">Feed</h1>
        <p className="lede">
          Where the Wire's stories come from, and who hears when something
          happens.
        </p>
        <p aria-live="polite" className="hint">
          {busy ? "Saving…" : ""}
        </p>
      </div>
      {error ? (
        <p className="notice admin__error" role="alert">
          {error}
        </p>
      ) : null}
      <FeedSource fields={fields} now={now} />
      <InboundHook
        endpoint={endpoint}
        pushed={pushed}
        run={runFor("in")}
        secret={secret?.for === "in" ? secret.value : null}
        state={fields["webhook.inboundSecret"]}
      />
      <OutgoingHooks
        hooks={hooks}
        run={runFor("out")}
        secret={secret?.for === "out" ? secret.value : null}
      />
    </main>
  );
}
