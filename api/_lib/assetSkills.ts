import { timingSafeEqual } from "node:crypto";
import type { VercelRequest } from "@vercel/node";
import {
  type AgentSchedule,
  type AssetAgent,
  type AssetSkill,
  cleanAgent,
  cleanSkill,
  isDue,
  isTaskSkill,
  SKILL_BATCH,
  SKILL_OUTPUTS,
  type SkillOutput,
  TASK_MAX_FILES,
} from "../../config/assetSkills.js";
import {
  importedSkill,
  parseSkillMd,
  rawSkillUrl,
  skillPathIn,
  skillSearchOf,
  skillSourceUrls,
} from "../../config/skillImport.js";
import { runTask } from "./agentTask.js";
import type { Sql } from "./assetLibrary.js";
import { parseJsonBody } from "./parseBody.js";
import { assetsByUrl, runAgent, runSkillOn } from "./skillRunner.js";

/**
 * Skills and agents for the asset library (config/assetSkills.ts), served
 * from api/collections (the project is at Vercel's function limit):
 *
 *   GET  ?skills=1 → { skills, agents, ready }
 *   POST { action: "skills.save" | "skills.delete" | "skills.run" |
 *                  "agents.save" | "agents.delete" | "agents.run" }
 *   GET  ?cron=agents → every agent that is due (vercel.json's cron), with
 *        Authorization: Bearer $CRON_SECRET
 */

export interface Answer {
  body: unknown;
  status: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * Inside the function's 300 seconds (api/collections/index.ts), with room to
 * write the summary: a task with the app's tools takes minutes, not seconds.
 */
const RUN_MS = 240_000;

/** Postgres's "relation does not exist": the patch has not been run here. */
const isMissingTable = (err: unknown): boolean =>
  (err as { code?: string } | null)?.code === "42P01";

interface SkillRow {
  id: string;
  instruction: string;
  name: string;
  output: string;
}

interface AgentRow {
  created_by: string | null;
  enabled: boolean;
  id: string;
  last_run_at: string | Date | null;
  last_summary: string | null;
  name: string;
  prompt: string | null;
  schedule: string;
  skill_id: string;
  target: string | null;
  view_id: string | null;
}

const toSkill = (row: SkillRow): AssetSkill => ({
  id: row.id,
  instruction: row.instruction,
  name: row.name,
  output: row.output as SkillOutput,
});

const toAgent = (row: AgentRow): AssetAgent => ({
  enabled: row.enabled,
  id: row.id,
  lastRunAt: row.last_run_at ? new Date(row.last_run_at).toISOString() : null,
  lastSummary: row.last_summary,
  name: row.name,
  prompt: row.prompt ?? "",
  schedule: row.schedule as AgentSchedule,
  skillId: row.skill_id,
  target: row.target,
  viewId: row.view_id,
});

const listSkills = async (sql: Sql): Promise<AssetSkill[]> =>
  (
    (await sql`
      SELECT id, name, instruction, output FROM asset_skills ORDER BY lower(name)
    `) as SkillRow[]
  ).map(toSkill);

const agentRows = async (sql: Sql): Promise<AgentRow[]> =>
  (await sql`
    SELECT id, name, prompt, skill_id, view_id, target, schedule, enabled, created_by,
           last_run_at, last_summary
    FROM asset_agents ORDER BY created_at
  `) as AgentRow[];

const skillById = async (sql: Sql, id: unknown) => {
  if (typeof id !== "string" || !UUID.test(id)) {
    return null;
  }
  const [row] = (await sql`
    SELECT id, name, instruction, output FROM asset_skills WHERE id = ${id}
  `) as SkillRow[];
  return row ? toSkill(row) : null;
};

const everything = async (sql: Sql): Promise<Answer> => ({
  body: {
    agents: (await agentRows(sql)).map(toAgent),
    ready: true,
    skills: await listSkills(sql),
  },
  status: 200,
});

const saveSkill = async (
  sql: Sql,
  body: Record<string, unknown>
): Promise<Answer> => {
  const skill = cleanSkill(body.skill);
  if (!skill) {
    return {
      body: { error: "A skill needs a name, an instruction and a result" },
      status: 400,
    };
  }
  const id = typeof body.id === "string" && UUID.test(body.id) ? body.id : null;
  if (id) {
    await sql`
      UPDATE asset_skills
      SET name = ${skill.name}, instruction = ${skill.instruction},
          output = ${skill.output}, updated_at = now()
      WHERE id = ${id}
    `;
    // A changed instruction means new answers: every file is due again.
    await sql`DELETE FROM asset_skill_runs WHERE skill_id = ${id}`;
  } else {
    await sql`
      INSERT INTO asset_skills (name, instruction, output)
      VALUES (${skill.name}, ${skill.instruction}, ${skill.output})
    `;
  }
  return await everything(sql);
};

const saveAgent = async (
  sql: Sql,
  userId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const agent = cleanAgent(body.agent);
  if (!(agent && UUID.test(agent.skillId))) {
    return {
      body: { error: "An agent needs a name, a skill and a schedule" },
      status: 400,
    };
  }
  const viewId = agent.viewId && UUID.test(agent.viewId) ? agent.viewId : null;
  const id = typeof body.id === "string" && UUID.test(body.id) ? body.id : null;
  if (id) {
    await sql`
      UPDATE asset_agents
      SET name = ${agent.name}, skill_id = ${agent.skillId}, view_id = ${viewId},
          target = ${agent.target}, prompt = ${agent.prompt},
          schedule = ${agent.schedule}, enabled = ${agent.enabled}
      WHERE id = ${id}
    `;
  } else {
    await sql`
      INSERT INTO asset_agents (name, prompt, skill_id, view_id, target, schedule, enabled, created_by)
      VALUES (${agent.name}, ${agent.prompt}, ${agent.skillId}, ${viewId}, ${agent.target}, ${agent.schedule},
              ${agent.enabled}, ${userId})
    `;
  }
  return await everything(sql);
};

/** A skill on the files chosen in the library, a batch per request. */
const runSkill = async (
  sql: Sql,
  userId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const skill = await skillById(sql, body.skillId);
  if (!skill) {
    return { body: { error: "That skill is gone" }, status: 404 };
  }
  const given = (Array.isArray(body.urls) ? body.urls : []).filter(
    (url): url is string => typeof url === "string"
  );
  if (isTaskSkill(skill)) {
    // A task runs once, handed every file chosen (none is fine).
    const run = await runTask(
      sql,
      skill,
      given.slice(0, TASK_MAX_FILES),
      Date.now() + RUN_MS
    );
    return {
      body: { done: 1, failed: 0, report: run.report, skipped: 0 },
      status: 200,
    };
  }
  const urls = given.slice(0, SKILL_BATCH);
  if (urls.length === 0) {
    return { body: { error: "Pick some files" }, status: 400 };
  }
  const assets = await assetsByUrl(sql, urls);
  return { body: await runSkillOn(sql, skill, assets, userId), status: 200 };
};

/** An agent run now, from the admin: as far as the time allows. */
const runAgentNow = async (
  sql: Sql,
  userId: string,
  id: unknown
): Promise<Answer> => {
  const row = (await agentRows(sql)).find((r) => r.id === id);
  const skill = row ? await skillById(sql, row.skill_id) : null;
  if (!(row && skill)) {
    return { body: { error: "That agent is gone" }, status: 404 };
  }
  return {
    body: await runAgent(
      sql,
      toAgent(row),
      skill,
      row.created_by ?? userId,
      Date.now() + RUN_MS
    ),
    status: 200,
  };
};

/** How long one GitHub file may take before the next is tried. */
const FETCH_MS = 8000;

const readText = (url: string): Promise<string | null> =>
  fetch(url, { signal: AbortSignal.timeout(FETCH_MS) })
    .then((res) => (res.ok ? res.text() : null))
    .catch(() => null);

/**
 * The skill's SKILL.md found anywhere in its repo, from GitHub's list of the
 * repo's files (one request; GITHUB_TOKEN raises GitHub's limit if set).
 */
const searchRepo = async (source: string): Promise<string | null> => {
  const search = skillSearchOf(source);
  if (!search) {
    return null;
  }
  const token = process.env.GITHUB_TOKEN?.trim();
  const res = await fetch(
    `https://api.github.com/repos/${search.owner}/${search.repo}/git/trees/HEAD?recursive=1`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: AbortSignal.timeout(FETCH_MS),
    }
  ).catch(() => null);
  if (!res?.ok) {
    return null;
  }
  const data = (await res.json().catch(() => ({}))) as {
    tree?: { path?: unknown }[];
  };
  const paths = (data.tree ?? [])
    .map((entry) => entry.path)
    .filter((path): path is string => typeof path === "string");
  const skillFile = skillPathIn(paths, search.name);
  return skillFile ? rawSkillUrl(search, skillFile) : null;
};

/**
 * A skill from GitHub (config/skillImport.ts): the first SKILL.md the source
 * names that can be read, saved with the result asked for.
 */
const importSkill = async (
  sql: Sql,
  body: Record<string, unknown>
): Promise<Answer> => {
  const source = typeof body.source === "string" ? body.source : "";
  const output = SKILL_OUTPUTS.includes(body.output as SkillOutput)
    ? (body.output as SkillOutput)
    : // A task skill, as the Library's Add from GitHub makes by default.
      "actions";
  const urls = skillSourceUrls(source).slice(0, 3);
  if (urls.length === 0) {
    return {
      body: {
        error:
          "Paste an npx skills add command, owner/repo, owner/repo@skill, or a link to a SKILL.md on GitHub",
      },
      status: 400,
    };
  }
  const found = [...urls];
  for (let i = 0; i < found.length; i += 1) {
    const url = found[i] ?? "";
    // biome-ignore lint/performance/noAwaitInLoops: the first that reads wins
    const text = await readText(url);
    const parsed = text ? parseSkillMd(text.slice(0, 200_000)) : null;
    if (parsed) {
      return await saveSkill(sql, { skill: importedSkill(parsed, output) });
    }
    // Not where skills usually sit: look through the repo's files once.
    if (i === found.length - 1 && found.length === urls.length) {
      const deep = await searchRepo(source);
      if (deep) {
        found.push(deep);
      }
    }
  }
  return {
    body: { error: `No SKILL.md found at ${source.trim()}` },
    status: 404,
  };
};

const post = async (
  sql: Sql,
  userId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  switch (body.action) {
    case "skills.save":
      return await saveSkill(sql, body);
    case "skills.import":
      return await importSkill(sql, body);
    case "skills.delete":
      if (typeof body.id === "string" && UUID.test(body.id)) {
        await sql`DELETE FROM asset_skills WHERE id = ${body.id}`;
      }
      return await everything(sql);
    case "skills.run":
      return await runSkill(sql, userId, body);
    case "agents.save":
      return await saveAgent(sql, userId, body);
    case "agents.delete":
      if (typeof body.id === "string" && UUID.test(body.id)) {
        await sql`DELETE FROM asset_agents WHERE id = ${body.id}`;
      }
      return await everything(sql);
    case "agents.run":
      return await runAgentNow(sql, userId, body.id);
    default:
      return { body: { error: "Unknown skills action" }, status: 400 };
  }
};

/** Whether a request is for skills or agents. */
export const isSkillRequest = (req: VercelRequest): boolean => {
  if (req.method === "GET") {
    return req.query.skills !== undefined;
  }
  const { action } = parseJsonBody(req.body);
  return (
    typeof action === "string" &&
    (action.startsWith("skills.") || action.startsWith("agents."))
  );
};

/** The admin's skills and agents request. */
export const skillsRequest = async (
  sql: Sql,
  userId: string,
  req: VercelRequest
): Promise<Answer> => {
  try {
    if (req.method === "GET") {
      return await everything(sql);
    }
    return await post(sql, userId, parseJsonBody(req.body));
  } catch (err) {
    if (isMissingTable(err)) {
      return req.method === "GET"
        ? { body: { agents: [], ready: false, skills: [] }, status: 200 }
        : {
            body: { error: "Skills need this site's database migrated" },
            status: 503,
          };
    }
    throw err;
  }
};

/** Whether the request carries the cron's secret. */
export const isCron = (authorization: string | undefined): boolean => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!(secret && authorization)) {
    return false;
  }
  const given = Buffer.from(authorization);
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
};

/** The daily cron: every agent that is due, in turn, inside one function. */
export const runDueAgents = async (sql: Sql): Promise<Answer> => {
  let rows: AgentRow[];
  try {
    rows = await agentRows(sql);
  } catch (err) {
    if (isMissingTable(err)) {
      return { body: { ran: [] }, status: 200 };
    }
    throw err;
  }
  const deadline = Date.now() + RUN_MS;
  const now = new Date();
  const ran: { agent: string; summary: string }[] = [];
  // One agent at a time, so each one checks the shared deadline after the
  // last has finished.
  const runFrom = async (index: number): Promise<void> => {
    const row = rows[index];
    if (!row) {
      return;
    }
    const agent = toAgent(row);
    if (isDue(agent, now) && Date.now() < deadline) {
      const skill = await skillById(sql, row.skill_id);
      if (skill) {
        const { summary } = await runAgent(
          sql,
          agent,
          skill,
          row.created_by,
          deadline
        );
        ran.push({ agent: agent.name, summary });
      }
    }
    await runFrom(index + 1);
  };
  await runFrom(0);
  return { body: { ran }, status: 200 };
};
