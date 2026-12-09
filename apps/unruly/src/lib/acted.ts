import { unstable_rethrow } from "next/navigation";

/**
 * A server action's answer: its value, or why it didn't work, in words.
 * A thrown error's message is hidden in production (React error 441), so
 * actions the author sees fail return the reason instead of throwing it.
 * Next's own redirects still pass through.
 */
export type Acted<T> = { error: string } | { ok: T };

export const acted = async <T>(job: () => Promise<T>): Promise<Acted<T>> => {
  try {
    return { ok: await job() };
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : "That didn't work." };
  }
};

/** On the page: the value, or the reason thrown as an Error to show. */
export const unwrap = <T>(answer: Acted<T>): T => {
  if ("error" in answer) {
    throw new Error(answer.error);
  }
  return answer.ok;
};
