"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { disconnectApp } from "@/app/connector-actions";
import { CopyField } from "@/components/feed/CopyField";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";
import "./Connector.css";

/**
 * Claude, connected to the person's own account: the address to add as a
 * custom connector in Claude, the steps, and each Claude connected now,
 * each with Disconnect. Claude then drafts in their voice, on their plan.
 */

export interface ConnectedApp {
  clientId: string;
  lastUsedAt: string | null;
  name: string;
}

const when = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        month: "short",
      }).format(new Date(iso))
    : "not used yet";

const STEPS = [
  "In Claude (claude.ai or the desktop app), open Settings, then Connectors.",
  "Choose Add custom connector. Name it Unruly Authors and paste the address below.",
  "Choose Connect, sign in here, and allow it.",
  'In a chat, ask: "Draft a LinkedIn post in my voice from today\'s Wire."',
];

export function ClaudeCard({
  apps,
  url,
}: {
  apps: ConnectedApp[];
  url: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const disconnect = (clientId: string) =>
    start(async () => {
      const result = await disconnectApp(clientId);
      setError(result.error);
      router.refresh();
    });
  return (
    <Card title="Claude">
      <p className="hint">
        Connect your own Claude. It reads your Wire and My Voice, writes drafts
        in your voice, and saves them to your Desk. It uses your Claude plan. It
        can't post or send anything for review.
      </p>
      <ol className="orderedList-primary">
        {STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <CopyField label="Connector address" value={url} />
      {error ? <Alert title={error} variant="danger" /> : null}
      {apps.length ? (
        <ul className="connector__apps">
          {apps.map((app) => (
            <li className="connector__app" key={app.clientId}>
              <span>
                <strong>{app.name}</strong>
                <span className="hint">
                  {" "}
                  · last used {when(app.lastUsedAt)}
                </span>
              </span>
              <Button
                disabled={busy}
                onClick={() => disconnect(app.clientId)}
                size="small"
                variant="danger"
              >
                Disconnect
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">Not connected yet.</p>
      )}
    </Card>
  );
}
