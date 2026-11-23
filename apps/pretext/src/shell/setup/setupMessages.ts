import { isStaticToolUIPart, type ToolUIPart, type UIMessage } from "ai";
import {
  type Answers,
  fillAsk,
  STEPS,
  type Step,
  type StepKind,
} from "./setupScript";

/**
 * The setup conversation as AI SDK messages. The messages are the one record
 * of where the setup stands: the answers are read back out of the tool
 * results in them, so the chat, the sheet and the dock cannot disagree.
 */

/** The tool the assistant "calls" to ask each kind of question. */
export const TOOL_FOR: Record<StepKind, string> = {
  choice: "askChoice",
  findings: "proposeFindings",
  form: "draftingForm",
  text: "askText",
  topics: "proposeTopics",
  upload: "requestUpload",
};

export interface AskInput {
  step: string;
}

/** The hidden opening message that starts the assistant off. */
export const KICKOFF = "Set up my first project.";

export const stepOf = (part: ToolUIPart) =>
  STEPS.find((s) => s.id === (part.input as AskInput | undefined)?.step);

/** Every question the assistant has asked, in order. */
export const askedParts = (messages: readonly UIMessage[]) =>
  messages.flatMap((m) =>
    m.role === "assistant" ? m.parts.filter(isStaticToolUIPart) : []
  );

const answersCache = new WeakMap<readonly UIMessage[], Answers>();

/** The answers so far: each answered question's tool output. */
export function answersFrom(messages: readonly UIMessage[]): Answers {
  const cached = answersCache.get(messages);
  if (cached) {
    return cached;
  }
  const answers: Record<string, unknown> = {};
  for (const part of askedParts(messages)) {
    const step = stepOf(part);
    if (step && part.state === "output-available") {
      answers[step.id] = part.output;
    }
  }
  answersCache.set(messages, answers as Answers);
  return answers as Answers;
}

/**
 * Back to a step: the conversation is cut at its question, and the question
 * is open again. Everything said after it goes.
 */
export function reopen(
  messages: readonly UIMessage[],
  stepId: string
): UIMessage[] {
  const kept: UIMessage[] = [];
  for (const message of messages) {
    const at = message.parts.findIndex(
      (p) => isStaticToolUIPart(p) && stepOf(p)?.id === stepId
    );
    if (at < 0) {
      kept.push(message);
      continue;
    }
    const part = message.parts[at] as ToolUIPart;
    const open = {
      input: part.input,
      state: "input-available",
      toolCallId: part.toolCallId,
      type: part.type,
    } as ToolUIPart;
    kept.push({ ...message, parts: [...message.parts.slice(0, at), open] });
    return kept;
  }
  return kept;
}

/**
 * Safe to keep: the assistant is not part-way through a sentence. A setup
 * left mid-question picks up from the last settled point.
 */
export function settled(messages: readonly UIMessage[]) {
  const last = messages.at(-1);
  if (!last || last.role === "user") {
    return true;
  }
  const part = last.parts.at(-1);
  if (!part) {
    return false;
  }
  if (isStaticToolUIPart(part)) {
    return true;
  }
  return part.type === "text" && part.state === "done";
}

/** A conversation for answers saved before the chat kept messages. */
export function messagesFrom(answers: Answers): UIMessage[] {
  const answered = STEPS.filter((s) => s.id in answers);
  if (answered.length === 0) {
    return [];
  }
  return [
    { id: "kickoff", parts: [{ text: KICKOFF, type: "text" }], role: "user" },
    {
      id: "assistant",
      parts: answered.flatMap((step: Step) => [
        {
          state: "done" as const,
          text: fillAsk(step, answers),
          type: "text" as const,
        },
        {
          input: { step: step.id },
          output: answers[step.id as keyof Answers],
          state: "output-available",
          toolCallId: `call-${step.id}`,
          type: `tool-${TOOL_FOR[step.kind]}`,
        } as ToolUIPart,
      ]),
      role: "assistant",
    },
  ];
}
