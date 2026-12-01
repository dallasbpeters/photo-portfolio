import type { Notice } from "./notify.js";

/**
 * Tells the owner a client is working on a review: a comment added or a
 * decision made on a numbered note.
 *
 * A client going through a review can leave hundreds of these in one sitting,
 * so they are grouped: the first one in each hour, per review, records an
 * activity row and sends the push and the email; the rest of that hour land
 * on the review without telling anyone again. The notice says where to look,
 * the review itself holds every comment.
 */

const MAX_BODY = 280;
const HOUR_MS = 60 * 60 * 1000;

export interface ReviewActivityInput {
  /** What happened: the comment's text, or the decision on a note. */
  action:
    | { body: string; type: "comment" }
    | { n: number | null; status: string; type: "decision" };
  /** Who did it, as they signed it. */
  by: string;
  now?: Date;
  review: { id: string; slug: string; title: string };
}

const clip = (s: string): string => {
  const flat = s.replace(/\s+/g, " ").trim();
  return flat.length > MAX_BODY ? `${flat.slice(0, MAX_BODY - 1)}…` : flat;
};

const describe = (action: ReviewActivityInput["action"]): string => {
  if (action.type === "decision") {
    return `Marked ${action.n ? `note ${action.n}` : "a note"} ${action.status}.`;
  }
  const text = clip(action.body);
  return text ? `“${text}”` : "Drew on a screen.";
};

export const reviewActivityNotice = ({
  action,
  by,
  now = new Date(),
  review,
}: ReviewActivityInput): Notice => {
  const who = by.trim() || "Your client";
  const hour = Math.floor(now.getTime() / HOUR_MS);
  const body = describe(action);
  return {
    body,
    dedupeKey: `review.feedback:${review.id}:${hour}`,
    email: true,
    kind: "review.feedback",
    meta: { slug: review.slug, type: action.type },
    subjectId: review.id,
    subjectType: "review",
    title: `${who} is leaving feedback on “${review.title}”`,
    url: `/admin/reviews/${encodeURIComponent(review.slug)}`,
  };
};
