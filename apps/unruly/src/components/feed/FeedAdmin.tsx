"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  chooseSource,
  type FeedResult,
  type FeedStatus,
} from "@/app/feed-actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import type { FieldKey, FieldState, Source } from "@/lib/settings";
import { BotSetup } from "./BotSetup";
import { type HookRow, OutgoingHooks } from "./FeedWebhooks";
import { PullSetup } from "./PullSetup";
import "../Pages.css";
import "./Feed.css";

/**
 * The Feed page. At the top, where the Wire's stories come from now. Below,
 * one tab per kind of source, each with only its own setup: Mitch's bot
 * pushes stories in; a database or a web feed is read; or the samples.
 * Webhooks out to other tools are tucked under Advanced.
 */

type Choice = Exclude<Source, "auto">;

const TABS: { key: Choice; label: string; blurb: string }[] = [
  {
    blurb:
      "Mitch's intel bot sends each fetch and each briefing here, with its Pattern of the Day. Nothing to open on his side.",
    key: "webhook",
    label: "Mitch's bot",
  },
  {
    blurb: "Read stories straight from a database, with a read-only login.",
    key: "database",
    label: "Database",
  },
  {
    blurb: "Read stories from a web address that lists them.",
    key: "feed",
    label: "Web feed",
  },
  {
    blurb: "The sample stories the Wire shows until a source is set up.",
    key: "sample",
    label: "Samples",
  },
];

function NowShowing({ status }: { status: FeedStatus }) {
  if (status.error) {
    return (
      <Alert
        title="The source isn't working, so the Wire shows samples."
        variant="danger"
      >
        {status.error}.
      </Alert>
    );
  }
  if (status.sample) {
    return (
      <Alert title="The Wire shows sample stories.">
        Pick a source below to show real ones.
      </Alert>
    );
  }
  return (
    <Alert
      title={`Live: ${status.count} stories from ${status.from}.`}
      variant="primary"
    />
  );
}

export function FeedAdmin({
  endpoint,
  fields,
  hooks,
  status,
}: {
  endpoint: string;
  fields: Record<FieldKey, FieldState>;
  hooks: HookRow[];
  status: FeedStatus;
}) {
  const router = useRouter();
  // Nothing set up yet: open on Mitch's bot, the source to set up first.
  const [tab, setTab] = useState<Choice>(
    status.inUse === "sample" ? "webhook" : status.inUse
  );
  const [error, setError] = useState<string | null>(null);
  const [outSecret, setOutSecret] = useState<string | null>(null);
  const [advanced, setAdvanced] = useState(hooks.length > 0);
  const [, start] = useTransition();
  const run = (job: () => Promise<FeedResult>) =>
    start(async () => {
      const result = await job();
      setError(result.error);
      if (result.secret) {
        setOutSecret(result.secret);
      }
      router.refresh();
    });
  const use = (source: Choice, values: Record<string, string> = {}) =>
    run(() => chooseSource(source, values));
  const shown = TABS.find((t) => t.key === tab) ?? TABS[0];

  return (
    <main className="screen feed">
      <div className="screen__head">
        <h1 className="title">Feed</h1>
        <p className="lede">Where the Wire's stories come from.</p>
      </div>
      <NowShowing status={status} />
      {error ? <Alert title={error} variant="danger" /> : null}

      <section aria-label="Source" className="panel">
        <nav aria-label="Sources" className="tabs-primary">
          {TABS.map((t) => (
            <button
              aria-current={tab === t.key ? "page" : undefined}
              className="tabs-primary__tab"
              key={t.key}
              onClick={() => setTab(t.key)}
              type="button"
            >
              {t.label}
              {status.inUse === t.key && !status.sample ? " · in use" : ""}
            </button>
          ))}
        </nav>
        <p className="hint">{shown?.blurb}</p>
        {tab === "webhook" ? (
          <BotSetup
            endpoint={endpoint}
            hasKey={Boolean(fields["webhook.inboundSecret"].hint)}
            inUse={status.inUse === "webhook"}
            onUse={() => use("webhook")}
            run={run}
            status={status}
          />
        ) : null}
        {tab === "database" || tab === "feed" ? (
          <PullSetup
            fields={fields}
            inUse={status.inUse === tab}
            key={tab}
            kind={tab}
            onUse={(values) => use(tab, values)}
            run={run}
          />
        ) : null}
        {tab === "sample" ? (
          <div className="actions actions--end">
            {status.inUse === "sample" ? (
              <span className="hint">The Wire shows the samples.</span>
            ) : (
              <Button onClick={() => use("sample")} variant="primary">
                Show the samples
              </Button>
            )}
          </div>
        ) : null}
      </section>

      <div className="actions">
        <Button onClick={() => setAdvanced((a) => !a)} variant="teritiary">
          {advanced ? "Hide advanced" : "Advanced: send events to other tools"}
        </Button>
      </div>
      {advanced ? (
        <OutgoingHooks hooks={hooks} run={run} secret={outSecret} />
      ) : null}
    </main>
  );
}
