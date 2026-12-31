import type { CoverColors } from "../config/coverScene";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/**
 * Story covers, drawn on the server (api/_lib/coverImage.ts). Each call makes
 * one picture and is billed, so nothing here retries.
 */

export interface CoverAsk {
  /** Scenes already drawn for this idea, to steer away from. */
  avoid?: string[];
  /** A cover to change; `idea` then says how. */
  changeUrl?: string;
  colors: CoverColors;
  /** `idea` is the scene itself, to be drawn as written. */
  exact?: boolean;
  idea: string;
  /** The brand whose names for colors to use, or null. */
  kitId: string | null;
  /** A picture whose style to match. */
  matchUrl?: string;
  /** One of COVER_SIZES, by id. */
  size: string;
  style: string;
  /** Which of several made at once this is, from 1. */
  take?: number;
}

export interface CoverAnswer {
  height: number;
  prompt: string;
  scene: string;
  url: string;
  width: number;
}

export const coversApi = {
  make: async (ask: CoverAsk): Promise<CoverAnswer> => {
    const res = await fetch(`${apiBase()}/api/brand-kits`, {
      body: JSON.stringify({ action: "cover", ...ask }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't make the cover"));
    }
    return (await res.json()) as CoverAnswer;
  },
};
