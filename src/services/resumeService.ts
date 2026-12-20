import type { ResumeContent } from "../../config/resumeContent";
import type {
  ResumeRecord,
  ResumeStatus,
  ResumeSummary,
} from "../../config/resumeRecord";
import type { ResumeDesign } from "../../config/resumeTemplates";
import { downloadPagePdf } from "../pages/pagePdf";
import {
  apiBase,
  authStorage,
  jsonHeaders,
  readPageError,
} from "./portfolioService";

/**
 * Resumes: listed, made and saved by the owner, read by anyone once
 * published. They ride on the proposals endpoint (api/_lib/resumes.ts).
 */

export interface ResumeChanges {
  content?: ResumeContent;
  design?: ResumeDesign;
  slug?: string;
  status?: ResumeStatus;
  title?: string;
}

const path = (): string => `${apiBase()}/api/proposals`;

const answer = async <T>(res: Response, fallback: string): Promise<T> => {
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
};

const post = async <T>(
  body: Record<string, unknown>,
  fallback: string
): Promise<T> =>
  answer<T>(
    await fetch(path(), {
      body: JSON.stringify(body),
      headers: jsonHeaders(),
      method: "POST",
    }),
    fallback
  );

export const resumesApi = {
  create: (input: { slug: string; template: string; title: string }) =>
    post<ResumeRecord>(
      { action: "resume.create", ...input },
      "Could not make the resume"
    ),
  /** One resume. Signed in, the address is its own, so no cache answers. */
  get: async (slug: string): Promise<ResumeRecord> => {
    const scope = authStorage.getToken() ? "&scope=admin" : "";
    return answer<ResumeRecord>(
      await fetch(`${path()}?resume=${encodeURIComponent(slug)}${scope}`, {
        headers: jsonHeaders(),
      }),
      "Could not open the resume"
    );
  },
  list: async (): Promise<ResumeSummary[]> =>
    answer<ResumeSummary[]>(
      await fetch(`${path()}?resumes=1`, { headers: jsonHeaders() }),
      "Could not load the resumes"
    ),
  /** The resume's page as a PDF, printed by the server. */
  pdf: (slug: string): Promise<void> =>
    downloadPagePdf(
      `/api/proposals/${encodeURIComponent(slug)}/pdf`,
      `resume-${slug}.pdf`,
      {},
      { kind: "resume" }
    ),
  remove: (id: string) =>
    post<void>({ action: "resume.delete", id }, "Could not delete the resume"),
  save: (id: string, changes: ResumeChanges) =>
    post<ResumeRecord>(
      { action: "resume.save", id, ...changes },
      "Could not save the resume"
    ),
};
