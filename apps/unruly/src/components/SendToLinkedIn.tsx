"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  connectLinkedIn,
  type LinkedInState,
  linkedInState,
  sendDraft,
  unschedule,
} from "@/app/post-actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import type { Draft } from "@/drafts/types";
import { unwrap } from "@/lib/acted";

/** An hour from now, as a datetime-local field takes it. */
const anHourOn = (): string => {
  const at = new Date(Date.now() + 60 * 60 * 1000);
  at.setSeconds(0, 0);
  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};

const sendWord = (busy: boolean, later: boolean) => {
  if (busy) {
    return "Sending…";
  }
  return later ? "Schedule" : "Post now";
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
    weekday: "short",
  });

/**
 * The draft straight to the author's own LinkedIn, through Zernio: now, or
 * at a time (it goes out on its own). Connecting the account first, when
 * it isn't. A scheduled draft says when, and can be taken back.
 */
export function SendToLinkedIn({
  draft,
  onSent,
  ready,
  text,
}: {
  draft: Draft;
  /** The draft as saved after sending, scheduling or unscheduling. */
  onSent: (saved: Draft) => void;
  /** The checks pass. */
  ready: boolean;
  text: string;
}) {
  const path = usePathname();
  const [state, setState] = useState<LinkedInState | null>(null);
  const [later, setLater] = useState(false);
  const [at, setAt] = useState(anHourOn);
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(draft.postError);

  useEffect(() => {
    linkedInState()
      .then(unwrap)
      .then(setState)
      .catch((e: unknown) => {
        // Said, not hidden: a broken key should be seen.
        setState({ account: null, ready: true });
        setError(e instanceof Error ? e.message : "LinkedIn isn't reachable.");
      });
  }, []);

  const run = (job: () => Promise<void>) =>
    start(async () => {
      try {
        setError(null);
        await job();
      } catch (e) {
        setError(e instanceof Error ? e.message : "That didn't work.");
      }
    });

  if (!state?.ready || draft.status === "posted") {
    return null;
  }
  if (draft.status === "scheduled" && draft.scheduledFor) {
    return (
      <Alert title={`Scheduled for ${when(draft.scheduledFor)}`}>
        <p>
          It goes out on your LinkedIn then, on its own. To change it,
          unschedule it first.
        </p>
        <div className="actions">
          <Button
            disabled={busy}
            onClick={() =>
              run(async () => onSent(unwrap(await unschedule(draft.id))))
            }
            type="button"
            variant="teritiary"
          >
            Unschedule
          </Button>
        </div>
      </Alert>
    );
  }
  if (!state.account) {
    return (
      <div className="actions actions--end">
        <span className="hint">
          Connect your LinkedIn to post or schedule from here.
        </span>
        <Button
          disabled={busy}
          onClick={() =>
            run(async () => {
              window.location.href = unwrap(await connectLinkedIn(path));
            })
          }
          type="button"
          variant="teritiary"
        >
          Connect LinkedIn
        </Button>
        {error ? <Alert variant="danger">{error}</Alert> : null}
      </div>
    );
  }
  const send = () =>
    run(async () =>
      onSent(
        unwrap(
          await sendDraft(
            draft.id,
            text,
            later ? new Date(at).toISOString() : null
          )
        )
      )
    );
  return (
    <div className="send">
      <div className="actions actions--end">
        <span className="hint">As {state.account.name} on LinkedIn</span>
        <label className="send__later">
          <input
            checked={later}
            onChange={(e) => setLater(e.target.checked)}
            type="checkbox"
          />
          Later
        </label>
        {later ? (
          <input
            aria-label="When it goes out"
            className="input input-primary send__time"
            min={anHourOn().slice(0, 16)}
            onChange={(e) => setAt(e.target.value)}
            type="datetime-local"
            value={at}
          />
        ) : null}
        <Button
          disabled={busy || !ready || !draft.id}
          onClick={send}
          type="button"
          variant="primary"
        >
          {sendWord(busy, later)}
        </Button>
      </div>
      {error ? <Alert variant="danger">{error}</Alert> : null}
    </div>
  );
}
