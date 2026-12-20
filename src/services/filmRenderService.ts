import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/** A render started by the kit editor's Render button. */
export interface FilmRenderJob {
  cmdId: string;
  label: string;
  sandboxId: string;
}

/** How far a render is (@remotion/vercel's getRenderProgress). */
export type FilmRenderProgress =
  | { overallProgress: number; stage: string }
  | { overallProgress: number; stage: "done"; url: string }
  | { message: string; overallProgress: number; stage: "error" }
  | { stage: "expired" };

const PATH = () => `${apiBase()}/api/brand-kits/film-render`;

/** Renders a kit's brand film again (api/brand-kits/film-render.ts). */
export const filmRenderApi = {
  progress: async (job: FilmRenderJob): Promise<FilmRenderProgress> => {
    const query = new URLSearchParams({
      cmdId: job.cmdId,
      sandboxId: job.sandboxId,
    });
    const res = await fetch(`${PATH()}?${query}`, { headers: jsonHeaders() });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't check the render"));
    }
    return (await res.json()) as FilmRenderProgress;
  },

  start: async (kitId: string): Promise<FilmRenderJob> => {
    const res = await fetch(PATH(), {
      body: JSON.stringify({ kitId }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "The render couldn't start"));
    }
    return (await res.json()) as FilmRenderJob;
  },
};
