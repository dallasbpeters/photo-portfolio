import type { ChatTransport, UIMessage, UIMessageChunk } from "ai";
import { chapters } from "../shell/manualChapters";

/**
 * Answers from the user manual: the entry that best matches the question,
 * favouring the chapter of the page you're on. Stands where the help
 * chatbot will; swapping it in changes only the transport.
 */

const STOP = new Set(
  "a an and are be can do does for how i if in is it my of on or should that the this to what when where which why with you your".split(
    " "
  )
);
const WORD = /[a-z0-9]+/g;
const SENTENCES = /[^.!?]+[.!?]+/g;
const WORD_MS = 18;

const words = (text: string) =>
  (text.toLowerCase().match(WORD) ?? []).filter(
    (w) => w.length > 2 && !STOP.has(w)
  );

export interface ManualAnswer {
  body: string;
  chapter: string;
  chapterId: string;
  title: string;
}

/** The best-matching manual entry, or null when nothing fits. */
export function answerFromManual(
  question: string,
  chapterId: string
): ManualAnswer | null {
  const asked = words(question);
  if (asked.length === 0) {
    return null;
  }
  let best: (ManualAnswer & { score: number }) | null = null;
  for (const chapter of chapters) {
    const weight = chapter.id === chapterId ? 1.5 : 1;
    for (const section of chapter.sections) {
      for (const entry of section.entries) {
        const title = entry.title.toLowerCase();
        const body = entry.body.toLowerCase();
        const score =
          weight *
          asked.reduce(
            (sum, w) =>
              sum + (title.includes(w) ? 3 : 0) + (body.includes(w) ? 1 : 0),
            0
          );
        if (!best || score > best.score) {
          best = {
            body: entry.body,
            chapter: chapter.title,
            chapterId: chapter.id,
            score,
            title: entry.title,
          };
        }
      }
    }
  }
  if (!best || best.score < 2) {
    return null;
  }
  const { score: _score, ...answer } = best;
  return answer;
}

/** The answer as a reply: its first sentences, and where it's from. */
export const replyFor = (question: string, chapterId: string): string => {
  const answer = answerFromManual(question, chapterId);
  if (!answer) {
    return "I couldn't find that in the user manual. Try asking about the documents this step needs, file types, or what happens next.";
  }
  const short = (answer.body.match(SENTENCES) ?? [answer.body])
    .slice(0, 3)
    .join("")
    .trim();
  return `${answer.title}: ${short} (From the manual: ${answer.chapter}.)`;
};

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      window.clearTimeout(timer);
      reject(signal.reason);
    });
  });

const SPLIT = /(?<= )/;

/** A chat transport that replies from the manual, word by word. */
export const manualTransport = (
  chapterId: string
): ChatTransport<UIMessage> => ({
  reconnectToStream: () => Promise.resolve(null),
  sendMessages: ({ abortSignal, messages }) => {
    const last = messages.at(-1);
    const question =
      last?.parts
        .flatMap((p) => (p.type === "text" ? [p.text] : []))
        .join(" ") ?? "";
    const text = replyFor(question, chapterId);
    return Promise.resolve(
      new ReadableStream<UIMessageChunk>({
        async start(controller) {
          const id = `answer-${Date.now()}`;
          try {
            controller.enqueue({ type: "start" });
            controller.enqueue({ type: "start-step" });
            await wait(350, abortSignal);
            controller.enqueue({ id, type: "text-start" });
            for (const word of text.split(SPLIT)) {
              controller.enqueue({ delta: word, id, type: "text-delta" });
              // biome-ignore lint/performance/noAwaitInLoops: words stream in turn
              await wait(WORD_MS, abortSignal);
            }
            controller.enqueue({ id, type: "text-end" });
            controller.enqueue({ type: "finish-step" });
            controller.enqueue({ finishReason: "stop", type: "finish" });
            controller.close();
          } catch (error) {
            controller.error(error);
          }
        },
      })
    );
  },
});
