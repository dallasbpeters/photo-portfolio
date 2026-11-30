import { createHash } from "node:crypto";
import type { ServerResponse } from "node:http";
import { createAnthropic } from "@ai-sdk/anthropic";
import {
  APICallError,
  convertToModelMessages,
  type JSONSchema7,
  jsonSchema,
  type LanguageModelUsage,
  streamText,
  tool,
  type UIMessage,
} from "ai";
import {
  AGENT_MODEL,
  type AgentMode,
  centsOf,
  MAX_CONVERSATION_BYTES,
  systemFor,
  toolsFor,
  VISITOR_CALLS_PER_MINUTE,
  VISITOR_DAILY_CENTS,
} from "../../config/canvasAgent.js";
import { pictureForClaude } from "./agentPicture.js";
import { claudeToken } from "./claudeAuth.js";
import type { getSql } from "./db.js";

/**
 * One step of the canvas agent: the conversation so far in, Claude's next
 * reply out. The board runs the tools in the reply and sends the results
 * back as the next step, so every edit happens in the browser, through the
 * board's own change path — the server never writes a board item here.
 *
 * Authenticated like claudeVision.ts: a token traded for Vercel's identity,
 * so there is no key to leak.
 */

type Sql = ReturnType<typeof getSql>;

/** Why a conversation will not be sent, or null if it will. */
export const conversationProblem = (raw: unknown): string | null => {
  if (!Array.isArray(raw) || raw.length === 0) {
    return "Nothing to send";
  }
  if (JSON.stringify(raw).length > MAX_CONVERSATION_BYTES) {
    return "This conversation is too long. Start a new one.";
  }
  // Only a person's and Claude's turns: an instruction cannot be slipped in
  // as a system message from the page.
  const shaped = raw.every(
    (m) =>
      m &&
      typeof m === "object" &&
      (m.role === "user" || m.role === "assistant") &&
      Array.isArray(m.parts)
  );
  if (!shaped) {
    return "That conversation is not well formed";
  }
  return raw[0].role === "user" ? null : "A conversation starts with a person";
};

export const callerOf = (
  headers: Record<string, string | string[] | undefined>
): string => {
  const forwarded = headers["x-forwarded-for"];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded) ?? "";
  const address = first.split(",")[0]?.trim() || "unknown";
  return createHash("sha256")
    .update(`canvas-agent:${address}`)
    .digest("hex")
    .slice(0, 32);
};

/**
 * Why a visitor may not ask now, or null if they may: too many calls in the
 * last minute from this address, or the board's visitors have spent the day's
 * allowance.
 */
export const visitorLimit = async (
  sql: Sql,
  boardId: string,
  caller: string
): Promise<string | null> => {
  const [row] = (await sql`
    SELECT
      count(*) FILTER (
        WHERE caller = ${caller} AND created_at > now() - interval '1 minute'
      )::int AS recent,
      coalesce(sum(cents), 0)::int AS spent
    FROM board_agent_calls
    WHERE board_id = ${boardId} AND mode = 'visitor'
      AND created_at > now() - interval '1 day'
  `) as { recent: number; spent: number }[];
  const cap =
    Number(process.env.CANVAS_AGENT_VISITOR_CENTS) || VISITOR_DAILY_CENTS;
  if ((row?.spent ?? 0) >= cap) {
    return "The assistant has done all it can on this board today. Try again tomorrow.";
  }
  if ((row?.recent ?? 0) >= VISITOR_CALLS_PER_MINUTE) {
    return "That is a lot of requests at once. Wait a minute and try again.";
  }
  return null;
};

/** What one reply used, as it is kept (db/patches/055). */
export interface CallUsage {
  cacheRead: number;
  cacheWrite: number;
  cents: number;
  input: number;
  model: string;
  output: number;
}

export const recordCall = async (
  sql: Sql,
  call: { boardId: string; caller: string; mode: AgentMode; usage: CallUsage }
): Promise<void> => {
  const u = call.usage;
  await sql`
    INSERT INTO board_agent_calls (
      board_id, mode, caller, model, input_tokens, output_tokens,
      cache_read_tokens, cache_write_tokens, cents
    )
    VALUES (
      ${call.boardId}, ${call.mode}, ${call.caller}, ${u.model}, ${u.input},
      ${u.output}, ${u.cacheRead}, ${u.cacheWrite}, ${u.cents}
    )
  `;
};

/** The AI SDK's count of a finished reply, as kept. */
export const usageOf = (usage: LanguageModelUsage): CallUsage => ({
  cacheRead: usage.inputTokenDetails.cacheReadTokens ?? 0,
  cacheWrite: usage.inputTokenDetails.cacheWriteTokens ?? 0,
  cents: centsOfUsage(usage),
  input: usage.inputTokenDetails.noCacheTokens ?? usage.inputTokens ?? 0,
  model: AGENT_MODEL,
  output: usage.outputTokens ?? 0,
});

/** Tools whose result is a picture for Claude to look at (analyze_image). */
const SEES_PICTURE = new Set(["analyze_image"]);

/**
 * analyze_image's result as Claude reads it: the board's words about the
 * picture, then the picture itself, redrawn as a JPEG Claude can read
 * (agentPicture.ts). A picture that cannot be fetched or read leaves the
 * words and a note, so one bad picture does not end the reply.
 */
export const pictureOutput = async (
  output: unknown,
  fetcher?: Parameters<typeof pictureForClaude>[1]
) => {
  const o = (output && typeof output === "object" ? output : {}) as Record<
    string,
    unknown
  >;
  const url = typeof o.picture === "string" ? o.picture : "";
  const text = { text: JSON.stringify(output ?? null), type: "text" as const };
  const data = url ? await pictureForClaude(url, fetcher) : null;
  if (!data) {
    const note = {
      text: "The picture could not be loaded, so it is not shown. Say so; do not guess what it shows.",
      type: "text" as const,
    };
    return { type: "content" as const, value: url ? [text, note] : [text] };
  }
  const picture = {
    data: { data, type: "data" as const },
    mediaType: "image/jpeg",
    type: "file" as const,
  };
  return { type: "content" as const, value: [text, picture] };
};

/** The agent's tools for the AI SDK: schemas only, run in the browser. */
const toolSet = (mode: AgentMode) =>
  Object.fromEntries(
    toolsFor(mode).map((t) => [
      t.name,
      tool({
        description: t.description,
        inputSchema: jsonSchema(t.input_schema as JSONSchema7),
        ...(SEES_PICTURE.has(t.name)
          ? { toModelOutput: ({ output }) => pictureOutput(output) }
          : {}),
      }),
    ])
  );

/** What a finished reply cost, from the AI SDK's count. */
export const centsOfUsage = (usage: LanguageModelUsage): number =>
  centsOf({
    cache_creation_input_tokens: usage.inputTokenDetails.cacheWriteTokens,
    cache_read_input_tokens: usage.inputTokenDetails.cacheReadTokens,
    input_tokens:
      usage.inputTokenDetails.noCacheTokens ?? usage.inputTokens ?? 0,
    output_tokens: usage.outputTokens ?? 0,
  });

/**
 * Claude's next reply, streamed to the browser as the AI SDK's UI message
 * stream: words as they are written, and each tool call for the board to
 * run. The tools have no `execute`, so the stream ends at the first round of
 * calls and the browser sends their results back as the next request.
 */
export const streamAgentReply = async ({
  memory,
  messages,
  mode,
  onUsage,
  response,
}: {
  /** What the agent already knows about the board (config/agentMemory.ts). */
  memory?: string;
  messages: UIMessage[];
  mode: AgentMode;
  onUsage: (usage: CallUsage) => Promise<void>;
  response: ServerResponse;
}): Promise<void> => {
  // Vercel's identity where federation is set up (every deployment); an
  // ANTHROPIC_API_KEY in the environment otherwise, for a machine without it.
  const token = await claudeToken();
  if (!(token || process.env.ANTHROPIC_API_KEY)) {
    throw new Error("Claude is not configured for this deployment");
  }
  const anthropic = token
    ? createAnthropic({ authToken: token })
    : createAnthropic();
  const tools = toolSet(mode);
  const result = streamText({
    maxOutputTokens: 16_000,
    messages: await convertToModelMessages(messages, { tools }),
    model: anthropic(AGENT_MODEL),
    onFinish: ({ totalUsage }) => onUsage(usageOf(totalUsage)),
    providerOptions: {
      anthropic: {
        // The tools and system prompt are the same every request, so they
        // are the cached prefix and each request pays for the new turns.
        cacheControl: { type: "ephemeral" },
        effort: mode === "owner" ? "medium" : "low",
        fallbacks: "default",
        thinking: { type: "adaptive" },
      },
    },
    // The fixed instructions first, so they stay the cached prefix; the
    // board's memory after them changes only when a note does.
    system: memory ? `${systemFor(mode)}\n\n${memory}` : systemFor(mode),
    tools,
  });
  await result.pipeUIMessageStreamToResponse(response, {
    // Thinking goes back with the next request, so it stays in the transcript.
    sendReasoning: true,
  });
};

export const isRateLimited = (err: unknown): boolean =>
  APICallError.isInstance(err) && err.statusCode === 429;
