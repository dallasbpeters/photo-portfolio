"use client";

import { useState } from "react";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import type { PostPlace } from "@/drafts/types";

const NAMES: Record<PostPlace, string> = {
  linkedin: "LinkedIn",
  substack: "Substack",
};

/**
 * "Did it go out?", asked after the author opened LinkedIn or Substack to
 * post a draft, and again wherever the draft shows until they answer: the
 * app can't see the post go out, so it asks. A link to the post is kept
 * with it when they paste one.
 */
export function DidItGoOut({
  busy = false,
  error = null,
  onNotYet,
  onPosted,
  opened,
  where,
}: {
  busy?: boolean;
  error?: string | null;
  onNotYet: () => void;
  onPosted: (url: string) => void;
  /** When they opened it, to say so; absent right after they did. */
  opened?: string | null;
  where: PostPlace;
}) {
  const [url, setUrl] = useState("");
  const when = opened
    ? ` on ${new Date(opened).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`
    : "";
  return (
    <Alert title="Did it go out?">
      <p>
        {where === "linkedin"
          ? `You opened LinkedIn to post this${when}.`
          : `You opened Substack Notes to post this${when}.`}{" "}
        If it's out, say so, and it moves to Published.
      </p>
      <label className="field">
        <span>
          Link to the post on {NAMES[where]}{" "}
          <span className="field__hint">(optional)</span>
        </span>
        <input
          className="input input-primary"
          inputMode="url"
          onChange={(e) => setUrl(e.target.value)}
          placeholder={
            where === "linkedin"
              ? "https://www.linkedin.com/posts/…"
              : "https://substack.com/@you/note/…"
          }
          type="url"
          value={url}
        />
      </label>
      {error ? <Alert variant="danger">{error}</Alert> : null}
      <div className="actions">
        <Button
          disabled={busy}
          onClick={() => onPosted(url)}
          type="button"
          variant="primary"
        >
          Yes, it's posted
        </Button>
        <Button
          disabled={busy}
          onClick={onNotYet}
          type="button"
          variant="teritiary"
        >
          Not yet
        </Button>
      </div>
    </Alert>
  );
}
