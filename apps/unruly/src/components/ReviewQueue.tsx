"use client";
import { useState, useTransition } from "react";
import { answerReview } from "@/app/admin-actions";
import { Button } from "@/components/kit/Button";
import type { ReviewItem } from "@/lib/data";
import type { Verdict } from "@/lib/emails";
import { LinkedInPreview } from "./LinkedInPreview";
import "./Pages.css";

/**
 * The posts waiting for an admin, each as it will look on LinkedIn. An
 * answer sends the post back to its author with an email: approved, or
 * with a note to work from.
 */

function ReviewCard({ item }: { item: ReviewItem }) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const answer = (verdict: Verdict) =>
    start(async () => {
      const result = await answerReview(item.draft.id, verdict, note);
      setError(result.error);
    });
  return (
    <section
      aria-label={`${item.author.name}: ${item.draft.storyTitle}`}
      className="panel review"
      id={item.draft.id}
    >
      <div className="review__head">
        <h2 className="heading">{item.author.name}</h2>
        <p className="hint">{item.draft.storyTitle}</p>
      </div>
      <LinkedInPreview
        name={item.author.name}
        role={item.author.role}
        text={item.draft.text}
      />
      <label className="field">
        Note to {item.author.name.split(" ")[0]}
        <span className="field__hint">
          Optional. It goes in the email with your answer.
        </span>
        <textarea
          className="input textarea-primary"
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          value={note}
        />
      </label>
      {error ? (
        <p className="notice admin__error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="actions actions--end">
        <Button
          disabled={busy || !note.trim()}
          onClick={() => answer("changes")}
          variant="teritiary"
        >
          Send back with note
        </Button>
        <Button
          disabled={busy}
          onClick={() => answer("approved")}
          variant="primary"
        >
          Approve
        </Button>
      </div>
    </section>
  );
}

export function ReviewQueue({ items }: { items: ReviewItem[] }) {
  return (
    <main className="screen">
      <div className="screen__head">
        <h1 className="title">Review</h1>
        <p className="lede">
          Posts authors sent for a second look. Each answer goes to the author
          by email.
        </p>
      </div>
      {items.length ? (
        items.map((item) => <ReviewCard item={item} key={item.draft.id} />)
      ) : (
        <p className="notice">Nothing is waiting for review.</p>
      )}
    </main>
  );
}
