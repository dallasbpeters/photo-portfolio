import type { ChatTransport, UIMessage, UIMessageChunk } from "ai";
import { isStaticToolUIPart } from "ai";
import { answersFrom, KICKOFF, stepOf, TOOL_FOR } from "./setupMessages";
import {
  type Answers,
  DONE_MESSAGE,
  fillAsk,
  nextStep,
  STEPS,
  type Step,
} from "./setupScript";
import { acknowledge, OPENING, replyTo, stageIntro } from "./setupTalk";

/**
 * The assistant, scripted. It stands where a model would: given the
 * conversation, it streams back the next question as text, then calls the
 * tool that shows the answer for it. A real model swaps in here, as an HTTP
 * transport; nothing else in the chat changes.
 */

/** A pause before the reply starts, while the assistant "thinks". */
const THINKING_MS = 450;
/** The pause between words as the reply streams in. */
const WORD_MS = 22;
/** Splits a reply into words, each keeping the space after it. */
const WORDS = /(?<= )/;

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      window.clearTimeout(timer);
      reject(signal.reason);
    });
  });

/** What the user typed last, when the last message is theirs. */
const typed = (message: UIMessage | undefined) =>
  message?.role === "user"
    ? message.parts
        .flatMap((p) => (p.type === "text" ? [p.text] : []))
        .join(" ")
    : null;

/** The step whose answer came in last: the latest answered tool call. */
const justAnswered = (message: UIMessage | undefined) => {
  const part = message?.parts
    .filter(isStaticToolUIPart)
    .filter((p) => p.state === "output-available")
    .at(-1);
  return part ? stepOf(part) : undefined;
};

const askFor = (step: Step | null, answers: Answers) => {
  if (!step) {
    return [DONE_MESSAGE];
  }
  return [stageIntro(step), fillAsk(step, answers)].filter(
    (line): line is string => Boolean(line)
  );
};

/**
 * What the assistant says next, as separate paragraphs: the first is about
 * what came before (a word on the answer, or a reply to what was typed),
 * the last asks the question that's due.
 */
const linesFor = (messages: UIMessage[], step: Step | null) => {
  const answers = answersFrom(messages);
  const last = messages.at(-1);
  const text = typed(last);
  if (text === KICKOFF) {
    return [OPENING, ...askFor(step, answers)];
  }
  if (text !== null) {
    const answer = replyTo(text, step);
    return step ? [answer, `So: ${fillAsk(step, answers)}`] : [answer];
  }
  const answered = justAnswered(last);
  return [
    ...(answered ? [acknowledge(answered, answers)] : []),
    ...askFor(step, answers),
  ];
};

async function stream(
  text: string,
  emit: (chunk: UIMessageChunk) => void,
  signal?: AbortSignal
) {
  const id = `text-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  emit({ id, type: "text-start" });
  for (const word of text.split(WORDS)) {
    emit({ delta: word, id, type: "text-delta" });
    // biome-ignore lint/performance/noAwaitInLoops: the words stream in turn
    await wait(WORD_MS, signal);
  }
  emit({ id, type: "text-end" });
}

async function reply(
  messages: UIMessage[],
  emit: (chunk: UIMessageChunk) => void,
  signal?: AbortSignal
) {
  const at = nextStep(answersFrom(messages));
  const step = at < 0 ? null : STEPS[at];
  emit({ type: "start" });
  emit({ type: "start-step" });
  for (const line of linesFor(messages, step)) {
    // biome-ignore lint/performance/noAwaitInLoops: one paragraph, then the next
    await wait(THINKING_MS, signal);
    await stream(line, emit, signal);
  }
  if (step) {
    emit({
      input: { step: step.id },
      toolCallId: `call-${step.id}-${Date.now()}`,
      toolName: TOOL_FOR[step.kind],
      type: "tool-input-available",
    });
  }
  emit({ type: "finish-step" });
  emit({ finishReason: step ? "tool-calls" : "stop", type: "finish" });
}

export const scriptedTransport: ChatTransport<UIMessage> = {
  reconnectToStream: () => Promise.resolve(null),
  sendMessages: ({ abortSignal, messages }) =>
    Promise.resolve(
      new ReadableStream<UIMessageChunk>({
        async start(controller) {
          try {
            await reply(
              messages,
              (chunk) => controller.enqueue(chunk),
              abortSignal
            );
            controller.close();
          } catch (error) {
            controller.error(error);
          }
        },
      })
    ),
};
