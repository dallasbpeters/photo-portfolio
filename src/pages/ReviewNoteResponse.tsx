import { type FormEvent, useState } from "react";
import {
  NOTE_STATUS_LABELS,
  NOTE_STATUSES,
  type NoteStatus,
} from "../../config/reviewDecision.js";
import { keepAuthor, savedAuthor, useFeedback } from "./ReviewFeedback";
import "./ReviewNoteResponse.css";

const dayFormat = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
});

/**
 * The client's answer to one numbered note, under the note: Accepted or Not
 * doing, who chose it, and a thread of comments on that note alone. Pressing
 * the chosen answer again clears it. A name is asked for once and kept, as
 * the page's other comments keep it.
 */
export function NoteResponse({
  pinId,
  screenId,
}: {
  pinId: string;
  screenId: string;
}) {
  const state = useFeedback();
  const [author, setAuthor] = useState(savedAuthor);
  const [asking, setAsking] = useState<NoteStatus | "comment" | null>(null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!state) {
    return null;
  }
  const decision = state.decisions[pinId];
  const comments = state.feedback.filter((f) => f.pinId === pinId && f.body);
  const named = author.trim() !== "";

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that");
    } finally {
      setBusy(false);
    }
  };

  const choose = (status: NoteStatus) => {
    if (!named) {
      setAsking(status);
      return;
    }
    const next = decision?.status === status ? null : status;
    void run(() => state.decide(pinId, next, author.trim()));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = author.trim();
    keepAuthor(name);
    if (asking === "comment") {
      void run(async () => {
        await state.postOnNote(pinId, screenId, body, name);
        setBody("");
        setAsking(null);
      });
      return;
    }
    if (asking) {
      const status = asking;
      void run(async () => {
        await state.decide(pinId, status, name);
        setAsking(null);
      });
    }
  };

  return (
    <div className="note-response">
      <div className="note-response__bar">
        <fieldset className="note-response__choices">
          <legend className="note-response__legend">Your decision</legend>
          {NOTE_STATUSES.map((status) => (
            <button
              aria-pressed={decision?.status === status}
              className={`note-response__choice note-response__choice--${status}`}
              disabled={busy}
              key={status}
              onClick={() => choose(status)}
              type="button"
            >
              {NOTE_STATUS_LABELS[status]}
            </button>
          ))}
        </fieldset>
        {decision ? (
          <span className="note-response__by">
            {decision.by}, {dayFormat.format(new Date(decision.at))}
          </span>
        ) : null}
        {asking === null ? (
          <button
            className="note-response__comment"
            onClick={() => setAsking("comment")}
            type="button"
          >
            Comment
          </button>
        ) : null}
      </div>
      {comments.length > 0 ? (
        <ul aria-label="Comments on this note" className="note-response__list">
          {comments.map((f) => (
            <li className="note-response__item" key={f.id}>
              <span className="note-response__author">{f.author}</span> {f.body}
            </li>
          ))}
        </ul>
      ) : null}
      {asking ? (
        <form className="note-response__form" onSubmit={submit}>
          {asking === "comment" ? (
            <textarea
              aria-label="Your comment on this note"
              className="review-feedback__text"
              onChange={(e) => setBody(e.target.value)}
              placeholder="Your comment"
              rows={2}
              value={body}
            />
          ) : null}
          <input
            aria-label="Your name"
            className="review-feedback__name"
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Your name"
            value={author}
          />
          <div className="review-feedback__actions">
            <button
              className="review-feedback__cancel"
              onClick={() => setAsking(null)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="review-feedback__post"
              disabled={
                busy || !named || (asking === "comment" && !body.trim())
              }
              type="submit"
            >
              {asking === "comment"
                ? "Post comment"
                : `Mark ${NOTE_STATUS_LABELS[asking].toLowerCase()}`}
            </button>
          </div>
        </form>
      ) : null}
      {error ? (
        <p className="review-feedback__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
