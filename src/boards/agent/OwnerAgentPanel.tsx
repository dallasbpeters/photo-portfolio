import { GripVertical } from "lucide-react";
import { useCallback, useMemo, useRef } from "react";
import { brandVoiceContext } from "../../../config/brandVoice.js";
import { Button } from "../../components/ui/button";
import type { BoardItem, BoardWire } from "../../types";
import { useActiveBrand, useBrandSwatches } from "../brand/ActiveBrand";
import { useDraggablePanel } from "../hooks/useDraggablePanel";
import { useBrandCopy } from "../studio/layouts/brandCopy";
import { DEFAULT_PALETTE } from "../studio/tools";
import { AgentChat } from "./AgentChat";
import { AgentThreadBar } from "./AgentThreadBar";
import { makeLayoutFrameItems } from "./layoutTool";
import { type OwnerToolContext, runOwnerTool } from "./ownerTools";
import { useAgentKitNodes } from "./useAgentKitNodes";
import { useAgentThreads } from "./useAgentThreads";
import { useCanvasAgent } from "./useCanvasAgent";
import "./OwnerAgentPanel.css";

/**
 * The canvas agent in the board editor.
 *
 * A floating panel, dragged by its header to wherever it covers nothing being
 * judged, and remembered there (useDraggablePanel, as the Studio does). New
 * work goes to the right of everything already on the board.
 *
 * Every step is an ordinary board edit, so ⌘Z takes them back one by one;
 * "Undo all" puts the board back as it was before the last request.
 */

interface Graph {
  items: BoardItem[];
  wires: BoardWire[];
}

export function OwnerAgentPanel({
  boardId,
  change,
  changeWires,
  frameImage,
  onClose,
  pending,
  runNode,
  selectionRef,
}: {
  boardId: string;
  change: (next: BoardItem[]) => void;
  changeWires: (next: BoardWire[]) => void;
  /** A designed frame drawn as one picture, for analyze_image. */
  frameImage?: OwnerToolContext["frameImage"];
  onClose: () => void;
  /** The editor's state as of the last edit (useBoardDocument). */
  pending: { current: Graph };
  runNode: (itemId: string, force: boolean) => Promise<void>;
  selectionRef: { current: string[] };
}) {
  const kit = useActiveBrand()?.kit ?? null;
  const copy = useBrandCopy();
  const palette = useMemo(() => {
    const entries = kit?.resolvedDoc.palette ?? [];
    return entries.length > 0 ? entries.map((p) => p.value) : DEFAULT_PALETTE;
  }, [kit]);
  const before = useRef<Graph | null>(null);
  const { kitNodes, makeKitNode } = useAgentKitNodes(kit);
  const drag = useDraggablePanel("board-agent:position");
  const swatches = useBrandSwatches(true);

  const read = useCallback(
    (): Graph => ({
      items: pending.current.items,
      wires: pending.current.wires,
    }),
    [pending]
  );

  const ctx = useMemo<OwnerToolContext>(
    () => ({
      boardId,
      brand: kit
        ? {
            colors: palette,
            name: copy?.name ?? "",
            voice: brandVoiceContext(kit.resolvedDoc) || undefined,
          }
        : null,
      change,
      changeWires,
      frameImage,
      kitNodes: () => kitNodes.current,
      makeKitNode,
      makeLayoutFrame: (input, graph) =>
        makeLayoutFrameItems(input, graph, {
          copy,
          palette,
          swatches: swatches ?? [],
        }),
      read,
      runNode: (itemId) => runNode(itemId, false),
      selected: () => selectionRef.current,
    }),
    [
      boardId,
      change,
      changeWires,
      copy,
      frameImage,
      kit,
      kitNodes,
      makeKitNode,
      palette,
      read,
      runNode,
      selectionRef,
      swatches,
    ]
  );

  const agent = useCanvasAgent({
    board: boardId,
    mode: "owner",
    runTool: (name, input) => runOwnerTool(ctx, name, input),
  });

  const chats = useAgentThreads(boardId, agent);

  const send = (text: string) => {
    before.current = read();
    agent.send(text);
  };

  const undoAll = () => {
    const was = before.current;
    if (!was) {
      return;
    }
    change(was.items);
    changeWires(was.wires);
    before.current = null;
  };

  return (
    <aside
      aria-label="Assistant"
      className={
        drag.dragging ? "owner-agent owner-agent--dragging" : "owner-agent"
      }
      style={drag.style}
    >
      <header className="owner-agent__header" {...drag.handleProps}>
        <GripVertical aria-hidden className="owner-agent__grip" size={14} />
        <h2 className="owner-agent__title">Assistant</h2>
        <Button onClick={onClose} type="button" variant="ghost">
          Close
        </Button>
      </header>
      <AgentThreadBar
        disabled={agent.busy || chats.opening}
        onNew={() => {
          before.current = null;
          chats.startNew();
        }}
        onOpen={(id) => {
          before.current = null;
          void chats.open(id);
        }}
        threadId={chats.threadId}
        threads={chats.threads}
      />
      <AgentChat
        actions={
          before.current ? (
            <Button onClick={undoAll} type="button" variant="outline">
              Undo all
            </Button>
          ) : null
        }
        busy={agent.busy}
        error={agent.error}
        hint="Say what you want on the board. Select pictures first to work with them. Each step can be undone."
        messages={agent.messages}
        onSend={send}
        onStop={agent.stop}
        status={agent.status}
      />
    </aside>
  );
}
