/**
 * What the client decided on one numbered note: they will do it, or they
 * won't. Kept in the review's doc under `decisions`, keyed by the note's id,
 * beside the client's comments (config/reviewFeedback.ts) and out of the
 * designer's draft, so a save from the editor never drops one.
 */

export type NoteStatus = "accepted" | "not-doing";

export const NOTE_STATUSES: NoteStatus[] = ["accepted", "not-doing"];

export const NOTE_STATUS_LABELS: Record<NoteStatus, string> = {
  accepted: "Accepted",
  "not-doing": "Not doing",
};

export interface ReviewDecision {
  /** When it was last set, ISO. */
  at: string;
  /** Who set it, as they signed their comments. */
  by: string;
  status: NoteStatus;
}

export type ReviewDecisions = Record<string, ReviewDecision>;

const MAX_BY = 80;
const MAX_ID = 64;
/** Letters, digits, "_" and "-": safe as an object key and in a DOM id. */
const NOTE_ID_PATTERN = /^[\w-]+$/;

export const isNoteStatus = (v: unknown): v is NoteStatus =>
  v === "accepted" || v === "not-doing";

const str = (v: unknown, max: number): string =>
  typeof v === "string" ? v.replace(/\0/g, "").trim().slice(0, max) : "";

/** One decision from the page or the database; null when it isn't one. */
export const cleanDecision = (v: unknown): ReviewDecision | null => {
  const raw = (v ?? {}) as Partial<ReviewDecision>;
  if (!isNoteStatus(raw.status)) {
    return null;
  }
  const at = new Date(String(raw.at ?? ""));
  return {
    at: Number.isNaN(at.getTime())
      ? new Date().toISOString()
      : at.toISOString(),
    by: str(raw.by, MAX_BY) || "Client",
    status: raw.status,
  };
};

/** A note id as the decisions are keyed, or "" when it can't be one. */
export const decisionKey = (v: unknown): string => {
  const id = str(v, MAX_ID);
  return NOTE_ID_PATTERN.test(id) ? id : "";
};

/** Every stored decision, cleaned. */
export const decisionsOf = (doc: unknown): ReviewDecisions => {
  const raw = (doc as { decisions?: unknown } | null)?.decisions;
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return {};
  }
  const out: ReviewDecisions = {};
  for (const [id, value] of Object.entries(raw)) {
    const key = decisionKey(id);
    const decision = cleanDecision(value);
    if (key && decision) {
      out[key] = decision;
    }
  }
  return out;
};
