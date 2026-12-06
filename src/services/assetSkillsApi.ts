import {
  type AssetAgent,
  type AssetSkill,
  SKILL_BATCH,
  type SkillRunResult,
} from "../../config/assetSkills";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/**
 * Skills and agents for the asset library (api/_lib/assetSkills.ts), served
 * by the collections route like the rest of the library.
 */

export interface SkillsState {
  agents: AssetAgent[];
  ready: boolean;
  skills: AssetSkill[];
}

const route = (): string => `${apiBase()}/api/collections`;

const post = async <T>(
  body: Record<string, unknown>,
  fallback: string
): Promise<T> => {
  const res = await fetch(route(), {
    body: JSON.stringify(body),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

export const assetSkillsApi = {
  deleteAgent: async (id: string): Promise<SkillsState> =>
    await post({ action: "agents.delete", id }, "Could not delete the agent"),
  deleteSkill: async (id: string): Promise<SkillsState> =>
    await post({ action: "skills.delete", id }, "Could not delete the skill"),
  /** A skill from a GitHub repo's SKILL.md (config/skillImport.ts). */
  importSkill: async (source: string, output: string): Promise<SkillsState> =>
    await post(
      { action: "skills.import", output, source },
      "Could not add the skill"
    ),
  list: async (): Promise<SkillsState> => {
    const res = await fetch(`${route()}?skills=1`, { headers: jsonHeaders() });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not load the skills"));
    }
    return (await res.json()) as SkillsState;
  },
  /** An agent's turn now: as far as one request's time allows. */
  runAgent: async (
    id: string
  ): Promise<{ left: number; result: SkillRunResult; summary: string }> =>
    await post({ action: "agents.run", id }, "The agent could not run"),
  /**
   * A skill on the chosen files, a batch per request so none runs out of
   * time; `onProgress` hears how many are done.
   */
  runSkill: async (
    skillId: string,
    urls: string[],
    onProgress?: (done: number) => void
  ): Promise<SkillRunResult> => {
    const total: SkillRunResult = { done: 0, failed: 0, skipped: 0 };
    // One batch after another, never at once: each request has the server's
    // full time to itself, and progress counts up in order.
    const runFrom = async (i: number): Promise<void> => {
      if (i >= urls.length) {
        return;
      }
      const part = await post<SkillRunResult>(
        {
          action: "skills.run",
          skillId,
          urls: urls.slice(i, i + SKILL_BATCH),
        },
        "The skill could not run"
      );
      total.done += part.done;
      total.failed += part.failed;
      total.skipped += part.skipped;
      onProgress?.(Math.min(urls.length, i + SKILL_BATCH));
      await runFrom(i + SKILL_BATCH);
    };
    await runFrom(0);
    return total;
  },
  /**
   * A skill that does tasks, once, handed every file chosen: a task is not
   * split into batches the way a picture-by-picture skill is.
   */
  runTask: async (skillId: string, urls: string[]): Promise<SkillRunResult> =>
    await post(
      { action: "skills.run", skillId, urls },
      "The task could not run"
    ),
  saveAgent: async (
    agent: Omit<AssetAgent, "id" | "lastRunAt" | "lastSummary">,
    id?: string
  ): Promise<SkillsState> =>
    await post(
      { action: "agents.save", agent, id },
      "Could not save the agent"
    ),
  saveSkill: async (
    skill: Omit<AssetSkill, "id">,
    id?: string
  ): Promise<SkillsState> =>
    await post(
      { action: "skills.save", id, skill },
      "Could not save the skill"
    ),
};
