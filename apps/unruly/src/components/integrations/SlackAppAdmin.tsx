"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { IntegrationResult } from "@/app/integration-actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";
import { type SlackApp, SlackAppForm } from "./SlackConnect";
import "../Pages.css";
import "../feed/Feed.css";
import "./Integrations.css";

/**
 * The one integration setting that is the site's: the Slack app behind
 * every team's "Add to Slack" button. Admins make it once. Each team's
 * own channels and webhooks are on its Integrations page.
 */
export function SlackAppAdmin({
  app,
  envSet,
}: {
  app: SlackApp;
  /** Set in Vercel, so this page can't change it. */
  envSet: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(!app.ready);
  const [, start] = useTransition();
  const run = (job: () => Promise<IntegrationResult>) =>
    start(async () => {
      const result = await job();
      setError(result.error);
      router.refresh();
    });
  return (
    <main className="screen screen--form">
      <div className="screen__head">
        <h1 className="title">Slack app</h1>
        <p className="lede">
          The app behind every team's Add to Slack button. Each team connects
          its own channels on its Integrations page.
        </p>
      </div>
      {error ? <Alert title={error} variant="danger" /> : null}
      <Card title="Slack app">
        <p className="hint">
          {app.ready
            ? "Set up. Teams see Add to Slack."
            : "Not set up. Until it is, teams paste a webhook address instead."}
        </p>
        {envSet ? (
          <p className="hint">
            The keys are set in Vercel, so they change there.
          </p>
        ) : null}
        {editing && !envSet ? (
          <SlackAppForm app={app} onDone={() => setEditing(false)} run={run} />
        ) : null}
        {editing || envSet ? null : (
          <div className="actions actions--end">
            <Button onClick={() => setEditing(true)} variant="teritiary">
              Change the Slack app
            </Button>
          </div>
        )}
      </Card>
    </main>
  );
}
