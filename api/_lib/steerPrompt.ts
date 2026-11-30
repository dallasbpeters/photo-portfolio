import { type Steer, steering } from "../../config/steer.js";
import { describeWithClaude } from "./claudeVision.js";

/**
 * A prompt rewritten away from what the owner rejected (config/steer.ts).
 *
 * Claude is shown the rejected pictures, then the liked ones, with the
 * owner's notes and the prompt. It says what the rejected ones share and
 * writes a new prompt that keeps what was asked for and leaves that look
 * behind. The image model is then given only the new words: it cannot read
 * a picture as "not this", but it can follow a prompt.
 */

const SYSTEM =
  "You are an art director steering an image generator. Reply with JSON only, no prose and no code fence.";

export interface Steered {
  /** One short line on what moved, shown on the node. */
  change: string;
  prompt: string;
}

const MAX_PROMPT = 2000;
const MAX_CHANGE = 200;

const instruction = (prompt: string, steer: Steer): string => {
  const r = steer.rejected.length;
  const l = steer.liked.length;
  const notes = [
    ...steer.rejected.map((m, i) =>
      m.note ? `Rejected ${i + 1}: ${m.note}` : ""
    ),
    ...steer.liked.map((m, i) => (m.note ? `Liked ${i + 1}: ${m.note}` : "")),
  ].filter(Boolean);
  return [
    `The owner asked for: "${prompt || "(no words; the pictures are the brief)"}"`,
    `The first ${r} image${r === 1 ? "" : "s"} above ${r === 1 ? "was" : "were"} REJECTED.${
      l > 0
        ? ` The next ${l} ${l === 1 ? "was" : "were"} LIKED: move toward ${l === 1 ? "it" : "them"}.`
        : ""
    }`,
    ...(notes.length > 0 ? ["The owner's notes:", ...notes] : []),
    "Find what the rejected images share (composition, framing, palette, lighting, style, medium, subject treatment) and steer clearly away from it.",
    "Keep every concrete thing the owner asked for. Do not add text or lettering to the picture unless asked.",
    'Return {"prompt": string, "change": string}.',
    "prompt: the new prompt for the image model, written positively (say what to show, not what to avoid), 30-120 words.",
    'change: under 15 words, what moved, e.g. "off centred studio product, toward low-angle outdoor light".',
  ].join("\n");
};

/** The model's reply as a steered prompt, or null when it isn't one. */
export const parseSteered = (reply: string): Steered | null => {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) {
    return null;
  }
  try {
    const raw = JSON.parse(reply.slice(start, end + 1)) as Record<
      string,
      unknown
    >;
    const prompt =
      typeof raw.prompt === "string"
        ? raw.prompt.trim().slice(0, MAX_PROMPT)
        : "";
    const change =
      typeof raw.change === "string"
        ? raw.change.trim().slice(0, MAX_CHANGE)
        : "";
    return prompt ? { change, prompt } : null;
  } catch {
    return null;
  }
};

/**
 * Kept for the life of a warm function: each picture of a batch is its own
 * request, and the same prompt and marks should be steered once, the same
 * way, not once per picture.
 */
const cache = new Map<string, Promise<Steered | null>>();
const CACHE_MAX = 50;

/**
 * The prompt steered away from the rejected pictures, or null when this
 * node is not steering. Throws when Claude cannot be reached, so the run
 * says so rather than quietly sending the prompt that made the rejects.
 */
export const steerPrompt = (
  prompt: string,
  steer: Steer
): Promise<Steered | null> => {
  if (!steering(steer)) {
    return Promise.resolve(null);
  }
  const key = JSON.stringify([prompt, steer.rejected, steer.liked]);
  const known = cache.get(key);
  if (known) {
    return known;
  }
  const made = describeWithClaude(
    [...steer.rejected, ...steer.liked].map((m) => m.url),
    SYSTEM,
    instruction(prompt, steer)
  ).then((reply) => {
    const steered = parseSteered(reply);
    if (!steered) {
      throw new Error("Claude did not return a steered prompt.");
    }
    return steered;
  });
  cache.set(key, made);
  made.catch(() => cache.delete(key));
  if (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      cache.delete(oldest);
    }
  }
  return made;
};
