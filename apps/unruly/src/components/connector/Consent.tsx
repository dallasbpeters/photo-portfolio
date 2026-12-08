"use client";
import { type ReactNode, useState, useTransition } from "react";
import { allowApp, type ConsentRequest, denyApp } from "@/app/oauth-actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { LoginBackdrop } from "@/components/LoginBackdrop";
import "../SignIn.css";
import "./Connector.css";

/**
 * The consent card: what the app (Claude) may do with the account, and
 * Allow or Don't allow. Or, for a request that can't go on, why.
 */

const MAY = [
  "Read the stories on your Wire",
  "Read My Voice: your role, topics, past posts and banned words",
  "Read your drafts, and save new ones to your Desk",
];

const MAY_NOT =
  "It can't post, send anything for review, or change My Voice. Posting stays with you, on the Desk.";

export function Consent({
  app,
  asked,
  email,
  logo,
  problem,
}: {
  app?: string;
  asked?: ConsentRequest;
  email?: string;
  logo: ReactNode;
  problem?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const answer = (job: (a: ConsentRequest) => Promise<string>) =>
    start(async () => {
      if (!asked) {
        return;
      }
      try {
        window.location.assign(await job(asked));
      } catch (e) {
        setError(e instanceof Error ? e.message : "That didn't work.");
      }
    });
  return (
    <main className="sign-in">
      <div className="sign-in__card">
        {logo}
        {problem ? (
          <>
            <h1 className="heading">Can't connect</h1>
            <Alert variant="danger">{problem}</Alert>
          </>
        ) : (
          <>
            <h1 className="heading">Connect {app}</h1>
            <p className="hint">
              {app} wants to use your Unruly Authors account ({email}), so it
              can draft posts in your voice.
            </p>
            <ul className="consent__list">
              {MAY.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="hint">{MAY_NOT}</p>
            {error ? <Alert variant="danger">{error}</Alert> : null}
            <Button
              disabled={busy}
              onClick={() => answer(allowApp)}
              variant="primary"
            >
              Allow
            </Button>
            <Button
              disabled={busy}
              onClick={() => answer(denyApp)}
              variant="teritiary"
            >
              Don't allow
            </Button>
            <p className="hint">
              You can disconnect it at any time, on Integrations.
            </p>
          </>
        )}
      </div>
      <div className="sign-in__art">
        <LoginBackdrop />
      </div>
    </main>
  );
}
