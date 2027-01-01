import type { AssetFilters } from "./assetLibrary.ts";

/**
 * Skills and agents for the asset library (api/_lib/assetSkills.ts).
 *
 * A skill is a saved instruction Claude follows on one picture at a time,
 * with one kind of result: tags added, alt text or a title written, notes
 * written, or a check that passes or fails (a failure is tagged and leaves a
 * comment saying why). An agent runs one skill on its own, daily or weekly,
 * over everything or over a saved view, and does each file only once.
 */

export const SKILL_OUTPUTS = [
  "tags",
  "alt",
  "title",
  "notes",
  "check",
  "actions",
] as const;
export type SkillOutput = (typeof SKILL_OUTPUTS)[number];

export const SKILL_OUTPUT_LABELS: Record<SkillOutput, string> = {
  actions: "Does tasks with the app's tools",
  alt: "Writes alt text",
  check: "Checks: pass or fail",
  notes: "Writes notes",
  tags: "Adds tags",
  title: "Writes a title",
};

export const AGENT_SCHEDULES = ["daily", "weekly", "manual"] as const;
export type AgentSchedule = (typeof AGENT_SCHEDULES)[number];

export const AGENT_SCHEDULE_LABELS: Record<AgentSchedule, string> = {
  daily: "Every day",
  manual: "Only when I run it",
  weekly: "Every week",
};

/** The tag a failed check leaves, so the failures are one filter away. */
export const NEEDS_ATTENTION_TAG = "needs attention";

export const MAX_SKILL_NAME = 60;
// Room for a skill brought in from GitHub, whose SKILL.md runs longer.
export const MAX_INSTRUCTION = 8000;
/** An agent's own direction, on top of its skill's. */
export const MAX_AGENT_PROMPT = 4000;
/** Files one skill request works on: inside a function's time. */
export const SKILL_BATCH = 6;

export interface AssetSkill {
  id: string;
  instruction: string;
  name: string;
  output: SkillOutput;
}

export interface AssetAgent {
  enabled: boolean;
  id: string;
  lastRunAt: string | null;
  /** What its last run did, in a line: "Tagged 12 · 3 left". */
  lastSummary: string | null;
  name: string;
  /**
   * The agent's own direction, given with its skill each run: what to do
   * this time, where, and how. Empty runs the skill as written.
   */
  prompt: string;
  schedule: AgentSchedule;
  skillId: string;
  /**
   * What a task agent works on: "board:<id>", "page:<slug>" or "kit:<id>"
   * (null for anywhere in the app). Picture-by-picture agents use viewId.
   */
  target: string | null;
  /** The saved view it works over; null for the whole library. */
  viewId: string | null;
}

/** What one run of a skill did to each file. */
export interface SkillRunResult {
  done: number;
  failed: number;
  /** What a task did, in its own words (a skill that does tasks). */
  report?: string;
  /** Files it could not read: clips, and pictures Claude can't open. */
  skipped: number;
}

/** Skills to start from: each one editable once added. */
export const STARTER_SKILLS: Omit<AssetSkill, "id">[] = [
  {
    instruction:
      "Tag this picture so it can be found later: the subject, the setting, the mood, the style and the medium.",
    name: "Tag for search",
    output: "tags",
  },
  {
    instruction:
      "Write alt text for someone who can't see it: what is in the picture and what matters about it.",
    name: "Alt text",
    output: "alt",
  },
  {
    instruction:
      "Give this picture a short, plain title, as a file name would.",
    name: "Give it a title",
    output: "title",
  },
  {
    instruction:
      "Fail it if it has a visible watermark, is blurred or out of focus, is badly cropped, or is too small or noisy to use. Otherwise pass it.",
    name: "Spot problems",
    output: "check",
  },
  {
    instruction: `Make story covers with make_cover: one illustration for each story you are told about.
- Your direction says which stories, which brand, and how many. If it names no story, make nothing and say that you need one.
- Make one cover for each story unless told otherwise. Every cover is paid for, so never make spares.
- Name the brand when the direction or your target names one. Its colors are then used by themselves.
- When you are told to draw like the pictures in a collection, find them with list_collections and library_list, look at a few with look_at_picture, and send up to four as references.
- Pick the model the direction asks for: an SVG one when it wants vector or SVG, otherwise leave it out.
- Covers are saved to the collection Story covers unless you are told another.
- Report each cover's story, the model, what the covers cost together and where they are.`,
    name: "Make story covers",
    output: "actions",
  },
];

/**
 * Agents to start from, each with the starter skill it runs. Run by hand until
 * a schedule is picked: what it makes is paid for.
 */
export interface StarterAgent {
  /** What to write in its direction, shown while that is empty. */
  ask: string;
  name: string;
  schedule: AgentSchedule;
  skill: string;
}

export const STARTER_AGENTS: readonly StarterAgent[] = [
  {
    ask: "Which stories need a cover, and for which brand? Add a size, a model, or a collection to draw like if you want one.",
    name: "Cover artist",
    schedule: "manual",
    skill: "Make story covers",
  },
];

const text = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const isOutput = (value: unknown): value is SkillOutput =>
  SKILL_OUTPUTS.includes(value as SkillOutput);

const isSchedule = (value: unknown): value is AgentSchedule =>
  AGENT_SCHEDULES.includes(value as AgentSchedule);

/** A skill as sent to be saved, or null when it is not one. */
export const cleanSkill = (raw: unknown): Omit<AssetSkill, "id"> | null => {
  const given = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const name = text(given.name, MAX_SKILL_NAME);
  const instruction = text(given.instruction, MAX_INSTRUCTION);
  if (!(name && instruction && isOutput(given.output))) {
    return null;
  }
  return { instruction, name, output: given.output };
};

/** An agent as sent to be saved, or null when it is not one. */
export const cleanAgent = (
  raw: unknown
): Omit<AssetAgent, "id" | "lastRunAt" | "lastSummary"> | null => {
  const given = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const name = text(given.name, MAX_SKILL_NAME);
  const skillId = text(given.skillId, 64);
  if (!(name && skillId && isSchedule(given.schedule))) {
    return null;
  }
  const viewId = text(given.viewId, 64) || null;
  const target = text(given.target, 100);
  return {
    enabled: given.enabled !== false,
    name,
    prompt: text(given.prompt, MAX_AGENT_PROMPT),
    schedule: given.schedule,
    skillId,
    target: AGENT_TARGET.test(target) ? target : null,
    viewId,
  };
};

/**
 * The skill as an agent runs it: the skill's instruction, then the agent's
 * own direction, which wins where they differ.
 */
export const directedSkill = <S extends Pick<AssetSkill, "instruction">>(
  skill: S,
  prompt: string
): S =>
  prompt.trim()
    ? {
        ...skill,
        instruction: `${skill.instruction}\n\nThis agent's direction (follow it where it differs from the above):\n${prompt.trim()}`,
      }
    : skill;

/** A task agent's target: a board, page or kit by its id or slug. */
export const AGENT_TARGET = /^(board|page|kit):[\w-]{1,80}$/;

const DAY_MS = 24 * 60 * 60 * 1000;
/** A little early is fine: the cron is daily, and its time drifts. */
const SLACK_MS = 2 * 60 * 60 * 1000;

/** Whether an agent should run now, from its schedule and its last run. */
export const isDue = (agent: AssetAgent, now: Date): boolean => {
  if (!agent.enabled || agent.schedule === "manual") {
    return false;
  }
  if (!agent.lastRunAt) {
    return true;
  }
  const every = agent.schedule === "weekly" ? 7 * DAY_MS : DAY_MS;
  return now.getTime() - Date.parse(agent.lastRunAt) >= every - SLACK_MS;
};

/**
 * A skill that does tasks: run once with the app's tools (api/_lib/
 * agentTask.ts), not picture by picture. Its files, when it has any, are what
 * it is given to work on.
 */
export const isTaskSkill = (skill: Pick<AssetSkill, "output">): boolean =>
  skill.output === "actions";

/** The most a task may spend in one run, in cents: Claude and any paid node. */
export const TASK_SPEND_CENTS = 200;
/** The most tool calls one run of a task makes. */
export const TASK_MAX_STEPS = 30;
/** The most files a task is handed at once. */
export const TASK_MAX_FILES = 100;

/** What Claude is told to return, by the skill's kind of result. */
const SHAPE: Record<SkillOutput, string> = {
  // Not asked per picture: a task runs once with the app's tools (agentTask).
  actions: "",
  alt: 'Return {"text": string}: alt text, under 160 characters, no "image of".',
  check:
    'Return {"pass": boolean, "reason": string}: whether it passes, and why in one plain sentence.',
  notes: 'Return {"text": string}: notes, under 120 words.',
  tags: 'Return {"tags": string[]}: 3 to 10 short lower-case tags, one idea each.',
  title: 'Return {"text": string}: a title of 2 to 8 words, no quotes.',
};

export const SKILL_SYSTEM =
  "You work on a design studio's asset library, one picture at a time. Follow the studio's instruction. Reply with JSON only, no prose and no code fence.";

/** The prompt for one picture: the instruction, what is known, the shape. */
export const skillPrompt = (
  skill: Pick<AssetSkill, "instruction" | "output">,
  known: { tags: string[]; title: string }
): string =>
  [
    `Instruction: ${skill.instruction}`,
    `What the library knows: title "${known.title}"; tags ${known.tags.length ? known.tags.join(", ") : "none"}.`,
    SHAPE[skill.output],
  ].join("\n");

export type SkillReply =
  | { kind: "tags"; tags: string[] }
  | { kind: "text"; text: string }
  | { kind: "check"; pass: boolean; reason: string };

/** Claude's reply as the skill's result, or null when it isn't one. */
export const parseSkillReply = (
  output: SkillOutput,
  reply: string
): SkillReply | null => {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) {
    return null;
  }
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(reply.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (output === "tags") {
    const tags = (Array.isArray(raw.tags) ? raw.tags : [])
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.trim().toLowerCase().slice(0, 40))
      .filter(Boolean)
      .slice(0, 10);
    return tags.length ? { kind: "tags", tags } : null;
  }
  if (output === "check") {
    return typeof raw.pass === "boolean"
      ? { kind: "check", pass: raw.pass, reason: text(raw.reason, 300) }
      : null;
  }
  const limit = output === "notes" ? 1200 : 200;
  const written = text(raw.text, limit);
  return written ? { kind: "text", text: written } : null;
};

/** A saved view's filters, or everything when an agent has no view. */
export type AgentScope = AssetFilters | null;
