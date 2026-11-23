import { useChat } from "@ai-sdk/react";
import {
  isStaticToolUIPart,
  lastAssistantMessageIsCompleteWithToolCalls,
  type ToolUIPart,
  type UIMessage,
} from "ai";
import { type ReactNode, useEffect, useRef } from "react";
import { useProjects } from "../../navigation";
import { nameProblem } from "../ProjectDialogs";
import {
  ChoiceAnswer,
  FindingsAnswer,
  FormAnswer,
  TextAnswer,
  TopicsAnswer,
  UploadAnswer,
} from "./SetupAnswers";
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
  const { projects } = useProjects();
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
      return (
        <TextAnswer
          check={
            step.id === "name"
              ? (value) => nameProblem(projects, value)
              : undefined
          }
          onAnswer={onAnswer}
          step={step}
        />
      );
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
    if (message.role !== "assistant") {
      continue;
    }
    message.parts.forEach((part, i) => {
      const key = `${message.id}-${i}`;
      if (part.type === "text") {
        const step = stepFor(message.parts, i, answers);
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
  const { accountId } = useProjects();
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
  const typing =
    status === "submitted" ||
    (status === "streaming" && lastPart?.type !== "text");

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
      {open && step ? (
        <div className="setup__answer">
          <AnswerFor
            key={open.toolCallId}
            onAnswer={(output) =>
              addToolOutput({
                output,
                tool: open.type.slice("tool-".length),
                toolCallId: open.toolCallId,
              })
            }
            step={step}
          />
        </div>
      ) : null}
    </div>
  );
}
