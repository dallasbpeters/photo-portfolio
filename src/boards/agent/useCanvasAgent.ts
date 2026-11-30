import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  isToolUIPart,
  lastAssistantMessageIsCompleteWithToolCalls,
  type UIMessage,
} from "ai";
import { useCallback, useMemo, useRef } from "react";
import {
  type AgentMode,
  MAX_AGENT_STEPS,
  MAX_PROMPT_CHARS,
} from "../../../config/canvasAgent";
import { apiBase, jsonHeaders } from "../../services/portfolioService";

/**
 * The canvas agent's loop, on the AI SDK's useChat.
 *
 * The endpoint streams Claude's reply (api/boards/agent.ts). Its tools have
 * no `execute` on the server, so each call arrives here, is run against the
 * board, and its result is added to the conversation; once every call in a
 * reply has a result, useChat sends the conversation back for the next step.
 *
 * Calls run one after another, in the order they arrive, even when Claude
 * asks for several at once: they change the same board, and the second often
 * reads what the first made.
 */

/** What a step says it is doing, in the panel. */
export const STEP_LABELS: Record<string, string> = {
  add_frame: "Adding a frame",
  add_node: "Adding a node",
  analyze_image: "Looking at a picture",
  delete_items: "Removing items",
  forget: "Forgetting a note",
  make_autolayout_frame: "Making an auto-layout frame",
  make_layout_frame: "Making a designed frame",
  move_items: "Moving items",
  place_image: "Placing a picture",
  read_board: "Reading the board",
  read_fields: "Reading the fields",
  remember: "Remembering",
  run_node: "Running a node",
  set_autolayout: "Setting auto layout",
  set_fields: "Changing fields",
  set_node_config: "Changing a node's settings",
  set_text: "Setting text",
  wire: "Wiring",
};

/** How many replies since the person last wrote: the loop's step count. */
export const stepsSinceAsked = (messages: UIMessage[]): number => {
  let steps = 0;
  for (const message of [...messages].reverse()) {
    if (message.role === "user") {
      break;
    }
    steps += message.parts.filter((p) => p.type === "step-start").length;
  }
  return steps;
};

/** Whether the last reply has a tool call the board has not finished. */
const toolsRunning = (messages: UIMessage[]): boolean =>
  (messages.at(-1)?.parts ?? []).some(
    (p) =>
      isToolUIPart(p) &&
      (p.state === "input-available" || p.state === "input-streaming")
  );

export const useCanvasAgent = ({
  board,
  mode,
  pass,
  runTool,
}: {
  board: string;
  mode: AgentMode;
  pass?: () => string | null;
  runTool: (name: string, input: unknown) => Promise<unknown>;
}) => {
  const queue = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef({ pass, runTool });
  latest.current = { pass, runTool };

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: `${apiBase()}/api/boards/agent`,
        body: () => ({ board, mode, pass: latest.current.pass?.() ?? null }),
        headers: () => {
          const out: Record<string, string> = {};
          new Headers(jsonHeaders()).forEach((value, key) => {
            out[key] = value;
          });
          return out;
        },
      }),
    [board, mode]
  );

  const chat = useChat({
    onToolCall: ({ toolCall }) => {
      const run = async () => {
        try {
          const output = await latest.current.runTool(
            toolCall.toolName,
            toolCall.input
          );
          chat.addToolOutput({
            output: output ?? { ok: true },
            tool: toolCall.toolName,
            toolCallId: toolCall.toolCallId,
          });
        } catch (err) {
          chat.addToolOutput({
            errorText: err instanceof Error ? err.message : "That did not work",
            state: "output-error",
            tool: toolCall.toolName,
            toolCallId: toolCall.toolCallId,
          });
        }
      };
      queue.current = queue.current.then(run);
    },
    sendAutomaticallyWhen: (options) =>
      lastAssistantMessageIsCompleteWithToolCalls(options) &&
      stepsSinceAsked(options.messages) < MAX_AGENT_STEPS,
    transport,
  });

  // useChat hands back a new object every render, but these four are the
  // same functions each time. The callbacks below depend on them, not on
  // `chat`, so they keep their identity: useAgentThreads re-runs its "open
  // the last chat" effect whenever `load` changes, and a `load` that changed
  // every render put the old chat back over each new message, stopping its
  // reply, and left the thread bar disabled for good.
  const { clearError, sendMessage, setMessages, stop } = chat;

  const send = useCallback(
    (prompt: string) => {
      const text = prompt.trim().slice(0, MAX_PROMPT_CHARS);
      if (text) {
        void sendMessage({ text });
      }
    },
    [sendMessage]
  );

  const reset = useCallback(() => {
    void stop();
    setMessages([]);
    clearError();
  }, [clearError, setMessages, stop]);

  /** Puts a saved conversation back, to carry on from where it stopped. */
  const load = useCallback(
    (messages: UIMessage[]) => {
      void stop();
      clearError();
      setMessages(messages);
    },
    [clearError, setMessages, stop]
  );

  const halt = useCallback(() => void stop(), [stop]);

  return {
    busy:
      chat.status === "submitted" ||
      chat.status === "streaming" ||
      toolsRunning(chat.messages),
    error: chat.error,
    load,
    messages: chat.messages,
    reset,
    send,
    status: chat.status,
    stop: halt,
  };
};
