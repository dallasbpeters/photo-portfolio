import { numberPins, type ReviewDoc } from "./review.js";
import type { ReviewDecision, ReviewDecisions } from "./reviewDecision.js";
import type { ReviewFeedback } from "./reviewFeedback.js";

/**
 * Everything a client said on a review, gathered for the designer: one thread
 * per numbered note that has a decision or comments, then comments on a screen
 * as a whole, then comments on the review as a whole.
 *
 * Notes keep the review's order (note 12 before note 59), because that is how
 * a client refers to them ("questions on items 12, 59, 61").
 */

export interface FeedbackThread {
  comments: ReviewFeedback[];
  decision: ReviewDecision | null;
  key: string;
  /** Newest comment or decision, ISO; "" when there is neither. */
  latestAt: string;
  /** The note's number across the review; null for screen or review comments. */
  n: number | null;
  noteTitle: string;
  pinId: string;
  screenId: string;
  screenTitle: string;
}

export type FeedbackFilter = "all" | "unresolved" | "comments" | "decisions";

export const FEEDBACK_FILTERS: { label: string; value: FeedbackFilter }[] = [
  { label: "All", value: "all" },
  { label: "Unresolved", value: "unresolved" },
  { label: "Has comment", value: "comments" },
  { label: "Decided", value: "decisions" },
];

const latest = (thread: Omit<FeedbackThread, "latestAt">): string =>
  [thread.decision?.at ?? "", ...thread.comments.map((c) => c.createdAt)]
    .sort()
    .at(-1) ?? "";

export const feedbackThreads = ({
  decisions,
  doc,
  feedback,
}: {
  decisions: ReviewDecisions;
  doc: ReviewDoc;
  feedback: ReviewFeedback[];
}): FeedbackThread[] => {
  const byPin = new Map<string, ReviewFeedback[]>();
  const byScreen = new Map<string, ReviewFeedback[]>();
  const general: ReviewFeedback[] = [];
  const pinIds = new Set(numberPins(doc).map(({ pin }) => pin.id));
  const screenIds = new Set(doc.screens.map((s) => s.id));
  for (const item of feedback) {
    if (item.pinId && pinIds.has(item.pinId)) {
      byPin.set(item.pinId, [...(byPin.get(item.pinId) ?? []), item]);
    } else if (item.screenId && screenIds.has(item.screenId)) {
      byScreen.set(item.screenId, [
        ...(byScreen.get(item.screenId) ?? []),
        item,
      ]);
    } else {
      general.push(item);
    }
  }

  const threads: Omit<FeedbackThread, "latestAt">[] = [];
  for (const { n, pin, screen } of numberPins(doc)) {
    const comments = byPin.get(pin.id) ?? [];
    const decision = decisions[pin.id] ?? null;
    if (comments.length > 0 || decision) {
      threads.push({
        comments,
        decision,
        key: `pin:${pin.id}`,
        n,
        noteTitle: pin.title,
        pinId: pin.id,
        screenId: screen.id,
        screenTitle: screen.title,
      });
    }
  }
  for (const screen of doc.screens) {
    const comments = byScreen.get(screen.id);
    if (comments) {
      threads.push({
        comments,
        decision: null,
        key: `screen:${screen.id}`,
        n: null,
        noteTitle: "",
        pinId: "",
        screenId: screen.id,
        screenTitle: screen.title,
      });
    }
  }
  if (general.length > 0) {
    threads.push({
      comments: general,
      decision: null,
      key: "review",
      n: null,
      noteTitle: "",
      pinId: "",
      screenId: "",
      screenTitle: "The review",
    });
  }
  return threads.map((t) => ({ ...t, latestAt: latest(t) }));
};

const hasText = (t: FeedbackThread) => t.comments.some((c) => c.body);

export const matchesFilter = (
  thread: FeedbackThread,
  filter: FeedbackFilter
): boolean => {
  switch (filter) {
    case "unresolved":
      return thread.comments.some((c) => !c.resolved);
    case "comments":
      return hasText(thread);
    case "decisions":
      return thread.decision !== null;
    default:
      return true;
  }
};
