import { numberPins, type ReviewDoc } from "./review.js";
import type { ReviewFeedback } from "./reviewFeedback.js";

/**
 * What changed on a client's comments since the last email: the designer's
 * replies and the comments marked resolved. It is what the "Send update"
 * email lists, and the editor shows the same counts before sending.
 */

export interface UpdateItem {
  /** The client's comment it answers or resolves, when there is one. */
  comment: string;
  /** "Note 12 · Login" or "Login" or "The review". */
  label: string;
  /** The designer's reply; "" for a resolved comment. */
  reply: string;
}

export interface ReviewUpdate {
  replies: UpdateItem[];
  resolved: UpdateItem[];
}

const after = (iso: string | undefined, since: string | null): boolean =>
  Boolean(iso) && (since === null || String(iso) > since);

export const reviewUpdate = ({
  doc,
  feedback,
  since,
}: {
  doc: ReviewDoc;
  feedback: ReviewFeedback[];
  /** The last email to the client, ISO; null when none went. */
  since: string | null;
}): ReviewUpdate => {
  const notes = new Map(
    numberPins(doc).map(({ n, pin, screen }) => [
      pin.id,
      `Note ${n} · ${screen.title || "Untitled screen"}`,
    ])
  );
  const screens = new Map(doc.screens.map((s) => [s.id, s.title]));
  const labelOf = (f: ReviewFeedback): string =>
    notes.get(f.pinId) ??
    (f.screenId ? (screens.get(f.screenId) ?? "A screen") : "The review");
  /** The client's comment sits where the reply does: same note, or same screen. */
  const sameSpot = (comment: ReviewFeedback, reply: ReviewFeedback) =>
    reply.pinId
      ? comment.pinId === reply.pinId
      : !comment.pinId && comment.screenId === reply.screenId;
  const fromClient = feedback.filter((f) => !f.fromDesigner && f.body);

  const replies = feedback
    .filter((f) => f.fromDesigner && f.body && after(f.createdAt, since))
    .map((reply) => ({
      comment:
        fromClient
          .filter((c) => sameSpot(c, reply) && c.createdAt < reply.createdAt)
          .at(-1)?.body ?? "",
      label: labelOf(reply),
      reply: reply.body,
    }));
  const resolved = fromClient
    .filter((f) => f.resolved && after(f.resolvedAt, since))
    .map((f) => ({ comment: f.body, label: labelOf(f), reply: "" }));
  return { replies, resolved };
};

export const isEmptyUpdate = (u: ReviewUpdate): boolean =>
  u.replies.length === 0 && u.resolved.length === 0;
