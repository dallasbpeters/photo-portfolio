import { Check, Crosshair, RefreshCw, Trash2, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { NOTE_STATUS_LABELS } from "../../../config/reviewDecision.js";
import type { ReviewFeedback } from "../../../config/reviewFeedback.js";
import {
  FEEDBACK_FILTERS,
  type FeedbackFilter,
  type FeedbackThread,
  feedbackThreads,
  matchesFilter,
} from "../../../config/reviewFeedbackThreads.js";
import { type ReviewRecord, reviewsApi } from "../../services/reviewService";
import { Button } from "../ui/button";
import { ReviewUpdateSender } from "./ReviewUpdateSender";

/**
 * What the client said on the review, at the top of the editor: every
 * comment and every Accepted / Not doing, grouped by note, with filters and
 * a jump to the note on its screen.
 */

export interface PinFocus {
  /** Changes on every jump, so jumping to the same note twice still works. */
  at: number;
  pinId: string;
  screenId: string;
}

/** Opens a screen's block, selects the note and scrolls to it. */
export const useFeedbackJump = (open: (screenId: string) => void) => {
  const [focus, setFocus] = useState<PinFocus | null>(null);
  const jump = (screenId: string, pinId: string) => {
    open(screenId);
    setFocus({ at: Date.now(), pinId, screenId });
  };
  return { focus, jump };
};

const when = (iso: string) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";

const DECISION_CLASS = {
  accepted: "bg-emerald-500/15 text-emerald-300",
  "not-doing": "bg-white/10 text-white/70",
} as const;

export function ReviewFeedbackPanel({
  onChange,
  onJump,
  review,
}: {
  onChange: (next: Partial<ReviewRecord>) => void;
  onJump: (screenId: string, pinId: string) => void;
  review: ReviewRecord;
}) {
  const [filter, setFilter] = useState<FeedbackFilter>("all");
  const [refreshing, setRefreshing] = useState(false);
  const threads = useMemo(
    () =>
      feedbackThreads({
        decisions: review.decisions,
        doc: review.doc,
        feedback: review.feedback,
      }),
    [review.decisions, review.doc, review.feedback]
  );
  const shown = threads.filter((t) => matchesFilter(t, filter));
  const counts = Object.fromEntries(
    FEEDBACK_FILTERS.map(({ value }) => [
      value,
      threads.filter((t) => matchesFilter(t, value)).length,
    ])
  ) as Record<FeedbackFilter, number>;

  const refresh = async () => {
    setRefreshing(true);
    try {
      const fresh = await reviewsApi.get(review.slug);
      onChange({ decisions: fresh.decisions, feedback: fresh.feedback });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't refresh");
    } finally {
      setRefreshing(false);
    }
  };

  const resolve = async (item: ReviewFeedback) => {
    try {
      const saved = await reviewsApi.resolveComment(
        review.slug,
        item.id,
        !item.resolved
      );
      onChange({
        feedback: review.feedback.map((f) => (f.id === item.id ? saved : f)),
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't update that comment"
      );
    }
  };

  const reply = async (thread: FeedbackThread, body: string) => {
    try {
      const saved = await reviewsApi.comment(review.slug, {
        author: "",
        body,
        marks: [],
        pinId: thread.pinId,
        screenId: thread.screenId,
        x: null,
        y: null,
      });
      onChange({ feedback: [...review.feedback, saved] });
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't post that");
      return false;
    }
  };

  const remove = async (item: ReviewFeedback) => {
    try {
      await reviewsApi.removeComment(review.slug, item.id);
      onChange({ feedback: review.feedback.filter((f) => f.id !== item.id) });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't remove that comment"
      );
    }
  };

  return (
    <div className="space-y-4">
      <ReviewUpdateSender onChange={onChange} review={review} />
      <div className="flex flex-wrap items-center gap-2">
        {FEEDBACK_FILTERS.map(({ label, value }) => (
          <Button
            aria-pressed={filter === value}
            key={value}
            onClick={() => setFilter(value)}
            size="sm"
            type="button"
            variant={filter === value ? "default" : "outline"}
          >
            {label} ({counts[value]})
          </Button>
        ))}
        <div className="ml-auto">
          <Button
            disabled={refreshing}
            onClick={() => void refresh()}
            size="sm"
            type="button"
            variant="ghost"
          >
            <RefreshCw size={14} />
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="text-sm text-white/50">
          {threads.length === 0
            ? "Nothing from the client yet. Comments and decisions on the published review show up here."
            : "Nothing matches this filter."}
        </p>
      ) : (
        <ul className="space-y-3">
          {shown.map((thread) => (
            <ThreadRow
              key={thread.key}
              onJump={onJump}
              onRemove={remove}
              onReply={reply}
              onResolve={resolve}
              thread={thread}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function ThreadRow({
  onJump,
  onRemove,
  onReply,
  onResolve,
  thread,
}: {
  onJump: (screenId: string, pinId: string) => void;
  onRemove: (item: ReviewFeedback) => Promise<void>;
  onReply: (thread: FeedbackThread, body: string) => Promise<boolean>;
  onResolve: (item: ReviewFeedback) => Promise<void>;
  thread: FeedbackThread;
}) {
  const { decision } = thread;
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const send = async () => {
    setPosting(true);
    if (await onReply(thread, draft.trim())) {
      setDraft("");
    }
    setPosting(false);
  };
  return (
    <li className="space-y-2 rounded-md border border-white/10 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 text-sm">
          {thread.n === null ? null : (
            <span className="mr-2 font-semibold">Note {thread.n}</span>
          )}
          <span className="text-white/60">
            {thread.screenTitle}
            {thread.noteTitle ? ` · ${thread.noteTitle}` : ""}
          </span>
        </p>
        {decision ? (
          <span
            className={`rounded px-2 py-0.5 text-xs ${DECISION_CLASS[decision.status]}`}
            title={`${decision.by}, ${when(decision.at)}`}
          >
            {NOTE_STATUS_LABELS[decision.status]} · {decision.by}
          </span>
        ) : null}
        {thread.screenId ? (
          <Button
            onClick={() => onJump(thread.screenId, thread.pinId)}
            size="sm"
            title={
              thread.pinId ? "Show this note on its screen" : "Show this screen"
            }
            type="button"
            variant="ghost"
          >
            <Crosshair size={14} />
            Show
          </Button>
        ) : null}
      </div>
      {thread.comments.map((item) => (
        <div
          className={`flex items-start gap-2 border-white/10 border-l-2 pl-3 ${item.resolved ? "opacity-50" : ""}`}
          key={item.id}
        >
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-white/60 text-xs">
              {item.author} · {when(item.createdAt)}
              {item.marks.length > 0 ? ` · ${item.marks.length} drawn` : ""}
              {item.resolved ? " · resolved" : ""}
            </p>
            {item.body ? (
              <p className="whitespace-pre-wrap text-sm">{item.body}</p>
            ) : null}
          </div>
          <Button
            aria-label={item.resolved ? "Reopen" : "Mark resolved"}
            onClick={() => void onResolve(item)}
            size="icon-sm"
            title={item.resolved ? "Reopen" : "Mark resolved"}
            type="button"
            variant="ghost"
          >
            {item.resolved ? <Undo2 size={14} /> : <Check size={14} />}
          </Button>
          <Button
            aria-label="Remove"
            onClick={() => void onRemove(item)}
            size="icon-sm"
            title="Remove"
            type="button"
            variant="ghost"
          >
            <Trash2 size={14} />
          </Button>
        </div>
      ))}
      <div className="flex items-start gap-2">
        <textarea
          aria-label="Reply"
          className="min-h-9 flex-1 rounded-md border border-white/10 bg-transparent px-3 py-2 text-sm"
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Reply… the client sees it on the review and in the next update"
          rows={1}
          value={draft}
        />
        <Button
          disabled={posting || !draft.trim()}
          onClick={() => void send()}
          size="sm"
          type="button"
          variant="outline"
        >
          {posting ? "Posting…" : "Reply"}
        </Button>
      </div>
    </li>
  );
}
