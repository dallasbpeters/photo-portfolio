import {
  applyFilters,
  EMPTY_FILTERS,
  type LibraryAsset,
} from "../../config/assetLibrary.js";
import {
  type AssetAgent,
  type AssetSkill,
  directedSkill,
  isTaskSkill,
  NEEDS_ATTENTION_TAG,
  parseSkillReply,
  SKILL_BATCH,
  SKILL_SYSTEM,
  type SkillOutput,
  type SkillReply,
  type SkillRunResult,
  skillPrompt,
  TASK_MAX_FILES,
} from "../../config/assetSkills.js";
import { runTask } from "./agentTask.js";
import {
  listAssets,
  listViews,
  type Sql,
  updateAssets,
} from "./assetLibrary.js";
import { describeWithClaude, visionReadable } from "./claudeVision.js";

/**
 * Running a skill: each picture sent to Claude with the skill's
 * instruction, and the reply written where it belongs. Remembered per file
 * (asset_skill_runs), so an agent does each file once.
 */

/** Pictures asked about at once: Claude's latency, not its limits. */
const AT_ONCE = 3;

const readable = (asset: LibraryAsset): boolean =>
  asset.kind === "image" && visionReadable(asset.url);

const remember = async (
  sql: Sql,
  skillId: string,
  url: string,
  ok: boolean
) => {
  await sql`
    INSERT INTO asset_skill_runs (skill_id, url, ok)
    VALUES (${skillId}, ${url}, ${ok})
    ON CONFLICT (skill_id, url) DO UPDATE SET ok = EXCLUDED.ok, ran_at = now()
  `;
};

/** A reply written to the file: its tags, words, or a failed check's mark. */
const apply = async (
  sql: Sql,
  skill: AssetSkill,
  url: string,
  reply: SkillReply,
  actorId: string | null
) => {
  if (reply.kind === "tags") {
    await updateAssets(sql, actorId, [url], { addTags: reply.tags });
    return;
  }
  if (reply.kind === "check") {
    if (reply.pass) {
      return;
    }
    await updateAssets(sql, actorId, [url], { addTags: [NEEDS_ATTENTION_TAG] });
    await sql`
      INSERT INTO asset_comments (url, body, author, author_id)
      VALUES (${url}, ${`${skill.name}: ${reply.reason || "Failed the check."}`},
              ${skill.name}, ${actorId}::uuid)
    `;
    return;
  }
  if (skill.output === "notes") {
    await updateAssets(sql, actorId, [url], { notes: reply.text });
    return;
  }
  // Alt text and titles live with each copy of the file.
  if (skill.output === "alt") {
    await sql`UPDATE photos SET alt = ${reply.text} WHERE url = ${url}`;
    await sql`UPDATE collection_items SET alt = ${reply.text} WHERE url = ${url}`;
  } else {
    await sql`UPDATE photos SET title = ${reply.text} WHERE url = ${url}`;
    await sql`UPDATE collection_items SET title = ${reply.text} WHERE url = ${url}`;
  }
};

/** One picture: asked, answered, written, remembered. */
const runOne = async (
  sql: Sql,
  skill: AssetSkill,
  asset: LibraryAsset,
  actorId: string | null
): Promise<"done" | "failed" | "skipped"> => {
  if (!readable(asset)) {
    await remember(sql, skill.id, asset.url, false);
    return "skipped";
  }
  try {
    const reply = parseSkillReply(
      skill.output,
      await describeWithClaude(
        [asset.url],
        SKILL_SYSTEM,
        skillPrompt(skill, { tags: asset.tags, title: asset.title }),
        skill.output === "notes" ? 900 : 400
      )
    );
    if (!reply) {
      await remember(sql, skill.id, asset.url, false);
      return "failed";
    }
    await apply(sql, skill, asset.url, reply, actorId);
    await remember(sql, skill.id, asset.url, true);
    return "done";
  } catch (err) {
    // Not remembered: a timeout or an outage is tried again next time.
    console.error(`Skill ${skill.name} on ${asset.url}`, err);
    return "failed";
  }
};

/** The next few files, then the rest after them. */
const runFrom = async (
  sql: Sql,
  skill: AssetSkill,
  assets: LibraryAsset[],
  actorId: string | null,
  result: SkillRunResult
): Promise<SkillRunResult> => {
  if (assets.length === 0) {
    return result;
  }
  const outcomes = await Promise.all(
    assets.slice(0, AT_ONCE).map((asset) => runOne(sql, skill, asset, actorId))
  );
  for (const outcome of outcomes) {
    result[outcome] += 1;
  }
  return runFrom(sql, skill, assets.slice(AT_ONCE), actorId, result);
};

/** A skill on some files, a few at a time. */
export const runSkillOn = (
  sql: Sql,
  skill: AssetSkill,
  assets: LibraryAsset[],
  actorId: string | null
): Promise<SkillRunResult> =>
  runFrom(sql, skill, assets, actorId, { done: 0, failed: 0, skipped: 0 });

/** The library's files by address, for a run on a chosen few. */
export const assetsByUrl = async (
  sql: Sql,
  urls: string[]
): Promise<LibraryAsset[]> => {
  const wanted = new Set(urls);
  const { assets } = await listAssets(sql);
  return assets.filter((asset) => wanted.has(asset.url));
};

/** The files an agent has still to do: its view, minus what its skill did. */
const pendingFor = async (
  sql: Sql,
  agent: AssetAgent
): Promise<LibraryAsset[]> => {
  const [{ assets }, views, ran] = await Promise.all([
    listAssets(sql),
    agent.viewId ? listViews(sql) : Promise.resolve([]),
    sql`SELECT url FROM asset_skill_runs WHERE skill_id = ${agent.skillId}` as unknown as Promise<
      { url: string }[]
    >,
  ]);
  const view = views.find((v) => v.id === agent.viewId);
  const done = new Set(ran.map((row) => row.url));
  return applyFilters(assets, view?.filters ?? EMPTY_FILTERS).filter(
    (asset) => !done.has(asset.url)
  );
};

const VERB: Record<SkillOutput, string> = {
  actions: "Worked on",
  alt: "Wrote alt text for",
  check: "Checked",
  notes: "Wrote notes for",
  tags: "Tagged",
  title: "Titled",
};

/** A run in a line, as the agent's list shows it. */
export const summaryOf = (
  output: SkillOutput,
  result: SkillRunResult,
  left: number
): string =>
  [
    `${VERB[output]} ${result.done}`,
    result.failed ? `${result.failed} failed` : "",
    result.skipped ? `${result.skipped} skipped` : "",
    left ? `${left} left` : "all done",
  ]
    .filter(Boolean)
    .join(" · ");

/**
 * An agent whose skill does tasks: one run with the app's tools, handed its
 * saved view's files when it has one. A task is not done per file, so it
 * runs whole each time it is due.
 */
const runTaskAgent = async (
  sql: Sql,
  agent: AssetAgent,
  skill: AssetSkill,
  deadline: number
): Promise<{ left: number; result: SkillRunResult; summary: string }> => {
  const [{ assets }, views] = await Promise.all([
    agent.viewId ? listAssets(sql) : Promise.resolve({ assets: [] }),
    agent.viewId ? listViews(sql) : Promise.resolve([]),
  ]);
  const view = views.find((v) => v.id === agent.viewId);
  const urls = view
    ? applyFilters(assets, view.filters)
        .slice(0, TASK_MAX_FILES)
        .map((asset) => asset.url)
    : [];
  let summary: string;
  let result: SkillRunResult;
  try {
    const run = await runTask(sql, skill, urls, deadline, agent.target);
    summary = run.report.slice(0, 300);
    result = { done: 1, failed: 0, report: run.report, skipped: 0 };
  } catch (err) {
    summary = `Failed: ${err instanceof Error ? err.message : "the task could not run"}`;
    result = { done: 0, failed: 1, skipped: 0 };
  }
  await sql`
    UPDATE asset_agents SET last_run_at = now(), last_summary = ${summary}
    WHERE id = ${agent.id}
  `;
  return { left: 0, result, summary };
};

/** One agent's turn, until its files run out or the time does. */
export const runAgent = async (
  sql: Sql,
  agent: AssetAgent,
  skill: AssetSkill,
  actorId: string | null,
  deadline: number
): Promise<{ left: number; result: SkillRunResult; summary: string }> => {
  // The skill with the agent's own direction after it.
  const directed = directedSkill(skill, agent.prompt);
  if (isTaskSkill(skill)) {
    return await runTaskAgent(sql, agent, directed, deadline);
  }
  const pending = await pendingFor(sql, agent);
  const result: SkillRunResult = { done: 0, failed: 0, skipped: 0 };
  // One batch after another, each started only once the last has finished.
  const runBatches = async (from: number): Promise<number> => {
    if (from >= pending.length || Date.now() >= deadline) {
      return from;
    }
    const batch = pending.slice(from, from + SKILL_BATCH);
    const part = await runSkillOn(sql, directed, batch, actorId);
    result.done += part.done;
    result.failed += part.failed;
    result.skipped += part.skipped;
    return runBatches(from + batch.length);
  };
  const next = await runBatches(0);
  const left = pending.length - next;
  const summary = summaryOf(skill.output, result, left);
  await sql`
    UPDATE asset_agents SET last_run_at = now(), last_summary = ${summary}
    WHERE id = ${agent.id}
  `;
  return { left, result, summary };
};
