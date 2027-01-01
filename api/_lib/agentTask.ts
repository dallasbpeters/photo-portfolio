import { createAnthropic } from "@ai-sdk/anthropic";
import {
  generateText,
  type JSONSchema7,
  jsonSchema,
  type StepResult,
  stepCountIs,
  type ToolSet,
  tool,
} from "ai";
import {
  type AssetSkill,
  TASK_MAX_STEPS,
  TASK_SPEND_CENTS,
} from "../../config/assetSkills.js";
import { AGENT_MODEL } from "../../config/canvasAgent.js";
import { boardNotes } from "./agentBoardNotes.js";
import type { Sql } from "./assetLibrary.js";
import { centsOfUsage } from "./canvasAgent.js";
import { claudeToken } from "./claudeAuth.js";
import { type CoverRun, coverRun, makeCoverTool } from "./coverTool.js";
import { type McpTool, ToolError } from "./mcp.js";
import { SITE_TOOLS, type ToolCtx } from "./mcpTools.js";

/**
 * A skill that does tasks (config/assetSkills.ts, output "actions"): Claude
 * with the skill's instruction and every tool the app gives the MCP
 * (api/_lib/mcpTools.ts): the Library, brand kits, proposals, invoices,
 * reviews, kit nodes and page frames. One registry, so a tool added for the
 * MCP is an agent's tool too. One more is an agent's alone: make_cover
 * (coverTool.ts), which spends money, and only for a task that asks for covers.
 *
 * Nobody answers questions during a run, so it works to the end by itself,
 * stopping at TASK_MAX_STEPS tool rounds, TASK_SPEND_CENTS or the deadline,
 * and reports what it changed in a line or two.
 */

const SYSTEM = `You work across a design studio's admin by yourself: its Library of files, boards (canvases: frames, text, notes, pictures), website pages built from section designs in a brand kit's components, brand kits, proposals, invoices, client reviews, kit components and page frames. Do the task you are given with the tools. No one will answer questions during the run, so decide sensibly and carry on. Read before you change anything, change only what the task asks for, and never send anything to a client (invoices you make stay drafts). Finish with a plain report of one or two sentences: what you changed, and anything you could not do.`;

export interface TaskRun {
  cents: number;
  report: string;
  steps: number;
}

const ASKS_FOR_COVERS = /\bcovers?\b/i;

/** The tools this task has: the site's, and covers when it asks for them. */
export const toolsFor = (
  instruction: string,
  covers: CoverRun
): McpTool<ToolCtx>[] =>
  ASKS_FOR_COVERS.test(instruction)
    ? [...SITE_TOOLS, makeCoverTool(covers)]
    : SITE_TOOLS;

/** The app's tools for the AI SDK, run here on the server. */
const appTools = (sql: Sql, tools: McpTool<ToolCtx>[]): ToolSet =>
  Object.fromEntries(
    tools.map((t) => [
      t.name,
      tool({
        description: t.description,
        execute: async (args: unknown) => {
          try {
            return await t.run(
              (args && typeof args === "object" ? args : {}) as Record<
                string,
                unknown
              >,
              { sql }
            );
          } catch (err) {
            // A tool's own failure is a result Claude can read and work round.
            return {
              error:
                err instanceof ToolError
                  ? err.message
                  : "That didn't work just now.",
            };
          }
        },
        inputSchema: jsonSchema(t.inputSchema as JSONSchema7),
      }),
    ])
  );

/** What the steps so far have cost, in cents. */
const spent = (steps: StepResult<ToolSet>[]): number =>
  steps.reduce((sum, step) => sum + centsOfUsage(step.usage), 0);

/** Kept back from the spending limit, so the last step can write a report. */
const REPORT_RESERVE_CENTS = 15;

/**
 * Whether this step is the last one allowed: by count, or by money left.
 * That step has no tools and writes the report, and it always runs: a step
 * can cost more than the reserve, so the run is never stopped for money
 * before it (it once was, and ended with no report).
 */
export const isLastStep = (stepNumber: number, spentCents: number): boolean =>
  stepNumber >= TASK_MAX_STEPS - 1 ||
  spentCents >= TASK_SPEND_CENTS - REPORT_RESERVE_CENTS;

const WRAP_UP =
  "You have reached your limit: no more tools. Write your report now, in one or two sentences: what you changed, and what is left undone.";

/**
 * The run's report: Claude's own words, or, when it stopped before writing
 * any, what it did, counted by tool, so a run at its limit still says
 * something.
 */
export const reportOf = (
  text: string,
  calls: readonly { toolName: string }[]
): string => {
  const own = text.trim().slice(0, 500);
  if (own) {
    return own;
  }
  if (calls.length === 0) {
    return "Stopped before doing anything (it reached its step or spending limit).";
  }
  const counts = new Map<string, number>();
  for (const { toolName } of calls) {
    counts.set(toolName, (counts.get(toolName) ?? 0) + 1);
  }
  const did = [...counts]
    .map(([name, n]) => (n > 1 ? `${name} ×${n}` : name))
    .join(", ");
  return `Stopped at its limit before writing a report. It did: ${did}.`.slice(
    0,
    500
  );
};

/** The task, as Claude is given it: the instruction, the files, the date. */
/** What a target names, for the task: "board:<id>" → the board <id>. */
const TARGET_WORDS: Record<string, string> = {
  board: "Work on the board",
  kit: "Work on the brand kit",
  page: "Work on the page with the address",
};

export const taskPrompt = (
  skill: Pick<AssetSkill, "instruction" | "name">,
  urls: string[],
  today: string,
  target: string | null = null
): string =>
  [
    `Today is ${today}. Your task, "${skill.name}":`,
    skill.instruction,
    target
      ? `${TARGET_WORDS[target.split(":")[0] ?? ""] ?? "Work on"} ${target.slice(target.indexOf(":") + 1)}.`
      : "",
    urls.length > 0
      ? `Work on these Library files:\n${urls.map((url) => `- ${url}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

/** One run of a task, to its end or its limits. */
export const runTask = async (
  sql: Sql,
  skill: Pick<AssetSkill, "instruction" | "name">,
  urls: string[],
  deadline: number,
  /** What the agent works on (config/assetSkills.ts AGENT_TARGET). */
  target: string | null = null
): Promise<TaskRun> => {
  const token = await claudeToken();
  if (!(token || process.env.ANTHROPIC_API_KEY)) {
    throw new Error("Claude is not configured for this deployment");
  }
  const anthropic = token
    ? createAnthropic({ authToken: token })
    : createAnthropic();
  // A board's notes go into the task itself: the brief, read before any tool.
  const boardId = target?.startsWith("board:") ? target.slice(6) : null;
  const notes = boardId ? await boardNotes(sql, boardId).catch(() => "") : "";
  const covers = coverRun(deadline);
  const result = await generateText({
    abortSignal: AbortSignal.timeout(Math.max(5000, deadline - Date.now())),
    maxOutputTokens: 4000,
    model: anthropic(AGENT_MODEL),
    // The last step allowed has no tools: Claude writes its report there.
    // It is told so in a message, so the instructions and tools before it
    // stay the same and are read from the cache.
    prepareStep: ({ messages, stepNumber, steps }) =>
      isLastStep(stepNumber, spent(steps) + covers.cents)
        ? {
            messages: [
              ...messages,
              { content: WRAP_UP, role: "user" as const },
            ],
            toolChoice: "none" as const,
          }
        : undefined,
    prompt: [
      taskPrompt(skill, urls, new Date().toISOString().slice(0, 10), target),
      notes,
    ]
      .filter(Boolean)
      .join("\n\n"),
    providerOptions: {
      // The instructions and the tools are the same at every step, so each
      // step pays in full only for what is new.
      anthropic: { cacheControl: { type: "ephemeral" } },
    },
    // Money ends a run through its last step (isLastStep), not here.
    stopWhen: stepCountIs(TASK_MAX_STEPS),
    system: SYSTEM,
    tools: appTools(sql, toolsFor(skill.instruction, covers)),
  });
  return {
    cents: spent(result.steps) + covers.cents,
    report: reportOf(
      result.text,
      result.steps.flatMap((step) => step.toolCalls)
    ),
    steps: result.steps.length,
  };
};
