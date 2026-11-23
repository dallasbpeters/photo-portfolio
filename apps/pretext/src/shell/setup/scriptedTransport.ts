import type { ChatTransport, UIMessage, UIMessageChunk } from "ai";
import { answersFrom, TOOL_FOR } from "./setupMessages";
import { DONE_MESSAGE, fillAsk, nextStep, STEPS } from "./setupScript";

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

async function reply(
  messages: UIMessage[],
  emit: (chunk: UIMessageChunk) => void,
  signal?: AbortSignal
) {
  const answers = answersFrom(messages);
  const at = nextStep(answers);
  const step = at < 0 ? null : STEPS[at];
  const text = step ? fillAsk(step, answers) : DONE_MESSAGE;
  const id = `text-${step?.id ?? "done"}-${Date.now()}`;

  emit({ type: "start" });
  emit({ type: "start-step" });
  await wait(THINKING_MS, signal);
  emit({ id, type: "text-start" });
  for (const word of text.split(WORDS)) {
    emit({ delta: word, id, type: "text-delta" });
    // biome-ignore lint/performance/noAwaitInLoops: the words stream in turn
    await wait(WORD_MS, signal);
  }
  emit({ id, type: "text-end" });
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
