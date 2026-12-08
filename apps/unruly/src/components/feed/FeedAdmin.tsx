"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  chooseSource,
  type FeedResult,
  type FeedStatus,
} from "@/app/feed-actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";
import type { FieldState, Source, TeamFieldKey } from "@/lib/settings";
import { BotSetup } from "./BotSetup";
import { DatabaseSetup } from "./DatabaseSetup";
import { NewsFeedSetup } from "./NewsFeedSetup";
import "../Pages.css";
import "./Feed.css";

/**
 * The Feed page. At the top, where the Wire's stories come from now. Below,
 * one tab per kind of source, each with only its own setup: Mitch's bot
 * pushes stories in; news feeds or a database are read; or the samples.
 * Telling other tools what happens is on the Integrations page.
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
    blurb:
      "Read the news sites your field follows, from their news feeds (RSS). Most sites have one.",
    key: "feed",
    label: "News feeds",
  },
  {
    blurb:
      "Read stories from a database your company keeps. You need one read-only link from whoever runs it.",
    key: "database",
    label: "Database",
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
  status,
}: {
  endpoint: string;
  fields: Record<TeamFieldKey, FieldState>;
  status: FeedStatus;
}) {
  const router = useRouter();
  // Nothing set up yet: open on Mitch's bot, the source to set up first.
  const [tab, setTab] = useState<Choice>(
    status.inUse === "sample" ? "webhook" : status.inUse
  );
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const run = (job: () => Promise<FeedResult>) =>
    start(async () => {
      const result = await job();
      setError(result.error);
      router.refresh();
    });
  const use = (source: Choice, values: Record<string, string> = {}) =>
    run(() => chooseSource(source, values));
  const shown = TABS.find((t) => t.key === tab) ?? TABS[0];

  return (
    <main className="screen screen--form">
      <div className="screen__head">
        <h1 className="title">Feed</h1>
        <p className="lede">
          Where your team's Wire stories come from. Only your team sees them.
        </p>
      </div>
      <NowShowing status={status} />
      {error ? <Alert title={error} variant="danger" /> : null}

      <Card title="Where stories come from">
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
        {tab === "feed" ? (
          <NewsFeedSetup
            addresses={fields["feed.url"]}
            hasToken={Boolean(fields["feed.token"].hint)}
            inUse={status.inUse === "feed"}
            onUse={(values) => use("feed", values)}
          />
        ) : null}
        {tab === "database" ? (
          <DatabaseSetup
            inUse={status.inUse === "database"}
            onUse={(values) => use("database", values)}
            savedLink={Boolean(fields["feed.databaseUrl"].hint)}
            savedTable={fields["feed.table"].value}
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
      </Card>

      <p className="hint">
        To tell Slack, Teams or other tools what happens here, see{" "}
        <Link href="/integrations">Integrations</Link>.
      </p>
    </main>
  );
}
