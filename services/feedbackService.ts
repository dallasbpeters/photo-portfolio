import type { FeedbackThread, FeedbackUser } from "../config/webFeedback";
import { apiBase, authStorage } from "./portfolioService";

/**
 * Website feedback from this site's own pages: the sign-in popup's trade
 * (app/feedback/sign-in) and the admin's Websites tab on the Comments page.
 * The widget on clients' sites has its own client (widget/feedback/api.ts).
 */

export interface FeedbackProjectSummary {
  createdAt: string;
  framer: boolean;
  id: string;
  key: string;
  kitId: string | null;
  name: string;
  open: number;
  origins: string[];
}

export type FeedbackStatusFilter = "open" | "resolved" | "all";

const endpoint = (query: string) =>
  `${apiBase()}/api/collections?feedback=${query}`;

const headers = (): Record<string, string> => {
  const token = authStorage.getToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const send = async <T>(url: string, init?: RequestInit): Promise<T> => {
  const res = await fetch(url, { ...init, headers: headers() });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok || data.error) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
};

const post = <T>(body: Record<string, unknown>) =>
  send<T>(endpoint("admin"), { body: JSON.stringify(body), method: "POST" });

export const feedbackApi = {
  createProject: (fields: { name: string; origins: string[] }) =>
    post<{ id: string }>({ action: "project.create", ...fields }),

  deleteProject: (id: string) =>
    post<{ ok: true }>({ action: "project.delete", id }),
  /** The widget's token for a page, for the signed-in client or admin. */
  grant: (key: string, origin: string) =>
    send<{ origin: string; token: string; user: FeedbackUser }>(
      endpoint(`grant&key=${encodeURIComponent(key)}`),
      { body: JSON.stringify({ origin }), method: "POST" }
    ),

  inbox: async (projectId: string | null, status: FeedbackStatusFilter) => {
    const project = projectId ? `&project=${projectId}` : "";
    const data = await send<{ threads: FeedbackThread[] }>(
      endpoint(`admin&inbox=1&status=${status}${project}`)
    );
    return data.threads;
  },

  projects: async () => {
    const data = await send<{ projects: FeedbackProjectSummary[] }>(
      endpoint("admin")
    );
    return data.projects;
  },

  remove: (id: string) => post<{ ok: true }>({ action: "remove", id }),

  reply: (projectId: string, parentId: string, body: string) =>
    post<{ id: string }>({ action: "reply", body, parentId, projectId }),

  rotateKey: (id: string) =>
    post<{ ok: true }>({ action: "project.rotate", id }),

  setResolved: (id: string, resolved: boolean) =>
    post<{ ok: true }>({ action: "status", id, resolved }),

  updateProject: (
    id: string,
    fields: Partial<{
      framer: boolean;
      kitId: string | null;
      name: string;
      origins: string[];
    }>
  ) => post<{ ok: true }>({ action: "project.update", id, ...fields }),
};
