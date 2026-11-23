import { useChat } from "@ai-sdk/react";
import {
  isStaticToolUIPart,
  lastAssistantMessageIsCompleteWithToolCalls,
  type ToolUIPart,
  type UIMessage,
} from "ai";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "../../kit/Button";
import { useProjects } from "../../navigation";
import { nameProblem } from "../ProjectDialogs";
import {
  ChoiceAnswer,
  FindingsAnswer,
  FormAnswer,
  TopicsAnswer,
  UploadAnswer,
} from "./SetupAnswers";
import { SetupComposer } from "./SetupComposer";
import { scriptedTransport } from "./scriptedTransport";
import { answersFrom, KICKOFF, settled, stepOf } from "./setupMessages";
import {
  type Answers,
  nextStep,
  STEPS,
  type Step,
  saidFor,
} from "./setupScript";
import { useSetup } from "./setupStore";

function AnswerFor({
  onAnswer,
  step,
}: {
  onAnswer: (value: unknown) => void;
  step: Step;
}) {
  switch (step.kind) {
    case "choice":
      return <ChoiceAnswer onAnswer={onAnswer} step={step} />;
    case "upload":
      return <UploadAnswer onAnswer={onAnswer} step={step} />;
    case "findings":
      return <FindingsAnswer onAnswer={onAnswer} />;
    case "topics":
      return <TopicsAnswer onAnswer={onAnswer} />;
    case "form":
      return <FormAnswer onAnswer={onAnswer} />;
    default:
      // Written answers go in the chat bar; only a Skip is offered here.
      return step.skippable ? (
        <div className="setup__choices">
          <Button onClick={() => onAnswer(null)} variant="ghost">
            Skip for now
          </Button>
        </div>
      ) : null;
  }
}

/** The step a reply is about: its question's tool call, or the one due. */
function stepFor(parts: UIMessage["parts"], from: number, answers: Answers) {
  const call = parts.slice(from).find(isStaticToolUIPart);
  if (call) {
    return stepOf(call);
  }
  const at = nextStep(answers);
  return at < 0 ? undefined : STEPS[at];
}

/** The log's lines: the assistant's words, what you said, stage headings. */
function lines(messages: readonly UIMessage[], answers: Answers) {
  const out: ReactNode[] = [];
  let stage: string | undefined;
  for (const message of messages) {
    if (message.role === "user") {
      const text = message.parts
        .flatMap((p) => (p.type === "text" ? [p.text] : []))
        .join(" ");
      if (text && text !== KICKOFF) {
        out.push(
          <li className="setup__message setup__message--you" key={message.id}>
            {text}
          </li>
        );
      }
      continue;
    }
    message.parts.forEach((part, i) => {
      const key = `${message.id}-${i}`;
      if (part.type === "text") {
        // A paragraph followed by another is about what came before (a word
        // on the last answer): the stage heading waits for the question.
        const before = message.parts[i + 1]?.type === "text";
        const step = before ? undefined : stepFor(message.parts, i, answers);
        if (step && step.stage !== stage) {
          ({ stage } = step);
          out.push(
            <li className="setup__stage" key={`${key}-stage`}>
              {stage}
            </li>
          );
        }
        out.push(
          <li className="setup__message setup__message--assistant" key={key}>
            {part.text}
          </li>
        );
        return;
      }
      const step =
        isStaticToolUIPart(part) && part.state === "output-available"
          ? stepOf(part)
          : undefined;
      if (step) {
        out.push(
          <li className="setup__message setup__message--you" key={key}>
            {saidFor(step, answers)}
          </li>
        );
      }
    });
  }
  return out;
}

/** The question waiting on you: the last tool call with no answer yet. */
const openCall = (messages: readonly UIMessage[]) => {
  const part = messages.at(-1)?.parts.at(-1);
  return part && isStaticToolUIPart(part) && part.state === "input-available"
    ? part
    : undefined;
};

/**
 * The conversation, on the AI SDK's chat. The assistant is scripted (see
 * scriptedTransport): each question streams in as text, then a tool call
 * that shows the kit control for its answer. Answering sends the tool's
 * result, and the chat carries on by itself. The conversation is kept in the
 * setup store as it settles, so it resumes on any page.
 */
export function SetupChat() {
  const { accountId, projects } = useProjects();
  const stored = useSetup();
  const { addToolOutput, messages, sendMessage, setMessages, status, stop } =
    useChat({
      id: `pretext-setup-${accountId}`,
      messages: stored.messages,
      transport: scriptedTransport,
    });
  const answers = answersFrom(messages);
  const applied = useRef(stored.revision);
  const log = useRef<HTMLOListElement>(null);

  // A change made outside the chat (Change on the sheet) replaces the
  // conversation; otherwise the chat's settled conversation is kept.
  useEffect(() => {
    if (applied.current !== stored.revision) {
      applied.current = stored.revision;
      stop();
      setMessages(stored.messages);
      return;
    }
    if (
      status === "ready" &&
      messages !== stored.messages &&
      settled(messages)
    ) {
      stored.keep(messages);
    }
  });

  // Start the conversation, or pick up where it stopped: whenever the chat
  // is idle and it is the assistant's turn: after the kick-off, after each
  // answer, and on arriving at a setup left part-way.
  useEffect(() => {
    if (status !== "ready") {
      return;
    }
    if (messages.length === 0) {
      sendMessage({ text: KICKOFF });
      return;
    }
    if (
      messages.at(-1)?.role === "user" ||
      lastAssistantMessageIsCompleteWithToolCalls({ messages })
    ) {
      sendMessage();
    }
  }, [messages, sendMessage, status]);

  // The newest line stays in view; only the log scrolls, never the page.
  useEffect(() => {
    const list = log.current;
    if (list) {
      list.scrollTop = list.scrollHeight;
    }
  });

  const open: ToolUIPart | undefined =
    status === "ready" ? openCall(messages) : undefined;
  const step = open ? stepOf(open) : undefined;
  const lastPart = messages.at(-1)?.parts.at(-1);
  // Dots while the assistant thinks, including between its paragraphs.
  const writing = lastPart?.type === "text" && lastPart.state === "streaming";
  const typing = status === "submitted" || (status === "streaming" && !writing);
  const [error, setError] = useState<string | null>(null);
  const answerWith = (output: unknown) => {
    if (!open) {
      return;
    }
    setError(null);
    addToolOutput({
      output,
      tool: open.type.slice("tool-".length),
      toolCallId: open.toolCallId,
    });
  };
  // Typed text answers a written question, or goes to the assistant.
  const send = (text: string) => {
    if (step?.kind === "text") {
      const problem = step.id === "name" ? nameProblem(projects, text) : null;
      setError(problem);
      if (!problem) {
        answerWith(text);
      }
      return;
    }
    setError(null);
    sendMessage({ text });
  };

  return (
    <div className="setup__chat">
      <ol aria-live="polite" className="setup__log" ref={log}>
        {lines(messages, answers)}
        {typing ? (
          <li
            aria-label="The assistant is typing"
            className="setup__message setup__message--assistant setup__typing"
          >
            <span />
            <span />
            <span />
          </li>
        ) : null}
      </ol>
      {open && step && !(step.kind === "text" && !step.skippable) ? (
        <div className="setup__answer">
          <AnswerFor key={open.toolCallId} onAnswer={answerWith} step={step} />
        </div>
      ) : null}
      <SetupComposer
        busy={status !== "ready"}
        error={error}
        onSend={send}
        step={step}
      />
    </div>
  );
}
