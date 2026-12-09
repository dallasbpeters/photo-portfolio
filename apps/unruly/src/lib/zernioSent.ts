/**
 * What a Zernio post answer says happened: out, scheduled, on its way, or
 * failed with why. Plain, so it is tested without Zernio.
 */

type Json = Record<string, unknown>;

const str = (v: unknown): string | null =>
  typeof v === "string" && v !== "" ? v : null;

const list = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);

const reasonOf = (data: Json): string | null =>
  str(data.error) ?? str(data.message);

export type SentStatus = "posted" | "scheduled" | "failed" | "pending";

export interface Sent {
  error: string | null;
  postUrl: string | null;
  providerId: string | null;
  status: SentStatus;
}

const STATUS: Record<string, SentStatus> = {
  cancelled: "failed",
  failed: "failed",
  partial: "failed",
  published: "posted",
  scheduled: "scheduled",
};

/** What a post answer says happened. */
export const readSent = (data: Json): Sent => {
  const post = data.post as Json | undefined;
  if (!post) {
    return {
      error: reasonOf(data) ?? "Zernio refused it.",
      postUrl: null,
      providerId: null,
      status: "failed",
    };
  }
  const entry = list(post.platforms)[0] ?? {};
  const status = STATUS[String(post.status)] ?? "pending";
  return {
    error:
      status === "failed"
        ? (str(entry.errorMessage) ?? "LinkedIn refused it.")
        : null,
    postUrl: str(entry.platformPostUrl),
    providerId: str(post._id),
    status,
  };
};
