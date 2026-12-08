"use client";
import { useId, useState } from "react";
import type { IntegrationResult } from "@/app/integration-actions";
import { saveSlackApp } from "@/app/integration-actions";
import { CopyField } from "@/components/feed/CopyField";
import { Button } from "@/components/kit/Button";

/**
 * Slack without copying addresses: "Add to Slack" (on the Integrations
 * row) signs in to Slack and picks a channel. Before the first time, the
 * team's owner makes the team's own Slack app, in this form: one button
 * opens Slack with it filled in, and its two keys go here. Each team has
 * its own app; none is shared.
 */

export interface SlackApp {
  callbackUrl: string;
  hasSecret: boolean;
  manifestUrl: string;
  ready: boolean;
}

export function SlackAppForm({
  app,
  onDone,
  run,
}: {
  app: SlackApp;
  onDone: () => void;
  run: (job: () => Promise<IntegrationResult>) => void;
}) {
  const idField = useId();
  const secretField = useId();
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  return (
    <form
      className="setting__group"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const result = await saveSlackApp({ clientId, clientSecret });
          if (!result.error) {
            onDone();
          }
          return result;
        });
      }}
    >
      <ol className="orderedList-primary">
        <li>
          Make the Slack app. Slack opens with everything filled in: pick your
          workspace, check it, and press Create.
        </li>
        <li>
          On the app's Basic Information page, copy the Client ID and the Client
          Secret, and paste them below.
        </li>
      </ol>
      <div className="actions">
        <Button
          href={app.manifestUrl}
          rel="noopener"
          target="_blank"
          variant="teritiary"
        >
          Make the Slack app ↗
        </Button>
      </div>
      <CopyField
        label="Redirect URL (already in the app)"
        value={app.callbackUrl}
      />
      <div className="panel__row">
        <div className="field">
          <label htmlFor={idField}>Client ID</label>
          <input
            autoComplete="off"
            className="input input-primary"
            id={idField}
            onChange={(e) => setClientId(e.target.value)}
            placeholder="1234567890.1234567890"
            required
            spellCheck={false}
            value={clientId}
          />
        </div>
        <div className="field">
          <label htmlFor={secretField}>Client Secret</label>
          <input
            autoComplete="off"
            className="input input-primary"
            id={secretField}
            onChange={(e) => setClientSecret(e.target.value)}
            placeholder={app.hasSecret ? "Saved. Paste to change it." : ""}
            required={!app.hasSecret}
            spellCheck={false}
            type="password"
            value={clientSecret}
          />
        </div>
      </div>
      <div className="actions actions--end">
        <Button onClick={onDone} variant="teritiary">
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          Save the Slack app
        </Button>
      </div>
    </form>
  );
}
