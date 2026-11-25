import { useCallback, useRef } from "react";
import { boardHistoryApi, boardPass } from "../../services/boardHistory";
import type { BoardItem } from "../../types";
import type { BrandComponent } from "../components/model";
import { AgentChat } from "./AgentChat";
import { useCanvasAgent } from "./useCanvasAgent";
import { runVisitorTool } from "./visitorTools";

/**
 * The canvas agent for a visitor, inside the edit panel: it changes the same
 * fields the panel lists, saved under the visitor's name, and nothing else.
 * The server limits how often it may be asked and how much a board's
 * visitors may spend on it in a day.
 */
export function VisitorAgent({
  author,
  board,
  components,
  items,
  onSaved,
}: {
  /** The visitor's name, as the history shows it. */
  author: string;
  /** The board's published slug. */
  board: string;
  components: BrandComponent[];
  items: BoardItem[];
  onSaved: () => Promise<void> | void;
}) {
  // The latest fields, read when a tool runs rather than when it was asked.
  const latest = useRef({ components, items });
  latest.current = { components, items };

  const runTool = useCallback(
    (name: string, input: unknown) =>
      runVisitorTool(
        {
          read: () => latest.current,
          save: async (changes) => {
            const { applied } = await boardHistoryApi.save(
              board,
              author,
              changes
            );
            await onSaved();
            return applied;
          },
        },
        name,
        input
      ),
    [author, board, onSaved]
  );
  const agent = useCanvasAgent({
    board,
    mode: "visitor",
    pass: () => boardPass(board),
    runTool,
  });

  if (!author) {
    return (
      <p className="visitor-edit__hint">
        Add your name to ask the assistant to make the changes.
      </p>
    );
  }
  return (
    <section aria-label="Assistant" className="visitor-edit__group">
      <h3 className="visitor-edit__frame">Or ask</h3>
      <AgentChat
        busy={agent.busy}
        error={agent.error}
        hint="Say what to change, for example: make the headline shorter."
        messages={agent.messages}
        onSend={agent.send}
        onStop={agent.stop}
        status={agent.status}
      />
    </section>
  );
}
