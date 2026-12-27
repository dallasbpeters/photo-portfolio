import type {
  FeedbackConfig,
  FeedbackDraft,
  FeedbackThread,
  FeedbackUser,
} from "../../config/webFeedback";

/**
 * The widget's calls to the site (api/_lib/webFeedback.ts), all through
 * /api/collections?feedback=<op>&key=<project>. The token is the widget's
 * own (api/_lib/feedbackToken.ts), sent as a Bearer header: no cookies
 * cross to the client's website.
 */

export class FeedbackError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export interface Api {
  comments: (url: string) => Promise<FeedbackThread[]>;
  config: () => Promise<FeedbackConfig>;
  create: (draft: FeedbackDraft) => Promise<{ id: string }>;
  me: () => Promise<FeedbackUser>;
  setResolved: (id: string, resolved: boolean) => Promise<void>;
}

export const makeApi = (
  base: string,
  key: string,
  token: () => string | null
): Api => {
  const call = async <T>(
    op: string,
    init: { body?: unknown; query?: string } = {}
  ): Promise<T> => {
    const auth = token();
    const res = await fetch(
      `${base}/api/collections?feedback=${op}&key=${encodeURIComponent(key)}${init.query ?? ""}`,
      {
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        credentials: "omit",
        headers: {
          ...(init.body === undefined
            ? {}
            : { "Content-Type": "application/json" }),
          ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
        },
        method: init.body === undefined ? "GET" : "POST",
      }
    );
    const data = (await res.json().catch(() => ({}))) as T & {
      error?: string;
    };
    if (!res.ok) {
      throw new FeedbackError(
        data.error || `Request failed (${res.status})`,
        res.status
      );
    }
    return data;
  };

  return {
    comments: async (url) =>
      (
        await call<{ threads: FeedbackThread[] }>("comments", {
          query: `&url=${encodeURIComponent(url)}`,
        })
      ).threads,
    config: () => call<FeedbackConfig>("config"),
    create: (draft) => call<{ id: string }>("create", { body: draft }),
    me: async () => (await call<{ user: FeedbackUser }>("me")).user,
    setResolved: async (id, resolved) => {
      await call("status", { body: { id, resolved } });
    },
  };
};
