import type { ChatStatus, UIMessage } from "ai";
import { getToolName, isToolUIPart } from "ai";
import type { ReactNode } from "react";
import { MAX_PROMPT_CHARS } from "../../../config/canvasAgent";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "../../components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "../../components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "../../components/ai-elements/prompt-input";
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from "../../components/ai-elements/tool";
import { STEP_LABELS } from "./useCanvasAgent";
import "./AgentChat.css";

/**
 * The conversation with the canvas agent, in AI Elements: what was asked,
 * each tool call as a row with its state (open it to see what was sent and
 * what came back), and what the agent said. Shared by the editor's panel and
 * the visitor's edit panel; the caller owns the frame around it.
 */

/** The endpoint's own words for a failure, not the JSON they came in. */
export const errorText = (error: Error): string => {
  try {
    const body = JSON.parse(error.message) as { error?: unknown };
    return typeof body.error === "string" ? body.error : error.message;
  } catch {
    return error.message;
  }
};

const Parts = ({ message }: { message: UIMessage }) =>
  message.parts.map((part, index) => {
    const key = `${message.id}-${index}`;
    if (part.type === "text") {
      return part.text.trim() ? (
        <MessageResponse key={key}>{part.text}</MessageResponse>
      ) : null;
    }
    if (isToolUIPart(part)) {
      const name = getToolName(part);
      return (
        <Tool key={key}>
          <ToolHeader state={part.state} title={STEP_LABELS[name] ?? name} />
          <ToolContent>
            <ToolInput input={part.input} />
            <ToolOutput errorText={part.errorText} output={part.output} />
          </ToolContent>
        </Tool>
      );
    }
    return null;
  });

export function AgentChat({
  actions,
  busy,
  error,
  hint,
  messages,
  onSend,
  onStop,
  status,
}: {
  /** Buttons for after a turn: undo it, start again. */
  actions?: ReactNode;
  busy: boolean;
  error?: Error;
  /** What to try, shown before the first message. */
  hint: string;
  messages: UIMessage[];
  onSend: (text: string) => void;
  onStop: () => void;
  status: ChatStatus;
}) {
  return (
    <div className="agent-chat">
      <Conversation>
        <ConversationContent>
          {messages.length === 0 ? (
            <ConversationEmptyState description={hint} title="Ask the board" />
          ) : (
            messages.map((message) => (
              <Message from={message.role} key={message.id}>
                <MessageContent>
                  <Parts message={message} />
                </MessageContent>
              </Message>
            ))
          )}
          {error ? (
            <p className="agent-chat__error">{errorText(error)}</p>
          ) : null}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>
      {actions && !busy && messages.length > 0 ? (
        <div className="agent-chat__actions">{actions}</div>
      ) : null}
      <PromptInput onSubmit={({ text }) => onSend(text)}>
        <PromptInputTextarea
          label="Ask the assistant"
          maxLength={MAX_PROMPT_CHARS}
          placeholder="Make a 3-frame carousel from these photos"
        />
        <PromptInputFooter>
          <PromptInputSubmit
            onStop={onStop}
            status={busy ? "streaming" : status}
          />
        </PromptInputFooter>
      </PromptInput>
    </div>
  );
}
