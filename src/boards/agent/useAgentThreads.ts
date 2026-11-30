import type { UIMessage } from "ai";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { ThreadSummary } from "../../../config/agentMemory";
import { agentHistoryApi } from "../../services/agentHistoryService";

/**
 * The owner's saved conversations with the canvas agent on one board.
 *
 * The last one opens again with the panel, so closing it loses nothing. Each
 * conversation is kept each time a reply finishes; "New" starts another,
 * and the list goes back to any earlier one. What the agent learned is in its
 * notes (config/agentMemory.ts), so a new conversation still knows the board.
 */

interface AgentLike {
  busy: boolean;
  load: (messages: UIMessage[]) => void;
  messages: UIMessage[];
  reset: () => void;
}

export const useAgentThreads = (boardId: string, agent: AgentLike) => {
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [opening, setOpening] = useState(true);
  // The messages last kept, so a re-render does not keep them again.
  const kept = useRef<UIMessage[] | null>(null);
  // Saves run one after another, each with the id the last one got, so two
  // finishing close together cannot make two copies of one conversation.
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const idRef = useRef<string | null>(null);
  idRef.current = threadId;
  const { busy, load, messages, reset } = agent;

  const refresh = useCallback(
    () =>
      agentHistoryApi
        .list(boardId)
        .then(({ threads: list }) => {
          setThreads(list);
          return list;
        })
        .catch(() => [] as ThreadSummary[]),
    [boardId]
  );

  const open = useCallback(
    async (id: string) => {
      try {
        const { thread } = await agentHistoryApi.read(boardId, id);
        kept.current = thread.messages;
        idRef.current = thread.id;
        setThreadId(thread.id);
        load(thread.messages);
      } catch (e) {
        toast.error(
          e instanceof Error ? e.message : "Could not open that chat"
        );
      }
    },
    [boardId, load]
  );

  // The last conversation, back as it was, when the panel opens. Once per
  // board: `open` is read through a ref so a caller whose `load` changes
  // identity cannot re-run this, which would put the last chat back over the
  // one being written and never clear `opening`.
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    let live = true;
    setOpening(true);
    refresh()
      .then(async (list) => {
        const [last] = list;
        if (live && last) {
          await openRef.current(last.id);
        }
      })
      .finally(() => live && setOpening(false));
    return () => {
      live = false;
    };
  }, [refresh]);

  // Kept each time a reply finishes.
  useEffect(() => {
    if (opening || busy || messages.length === 0 || kept.current === messages) {
      return;
    }
    kept.current = messages;
    const keep = async () => {
      try {
        const { id } = await agentHistoryApi.save(
          boardId,
          idRef.current,
          messages
        );
        idRef.current = id;
        setThreadId(id);
        await refresh();
      } catch {
        // Not worth a toast mid-conversation: the next reply tries again.
        kept.current = null;
      }
    };
    saving.current = saving.current.then(keep);
  }, [boardId, busy, messages, opening, refresh]);

  const startNew = useCallback(() => {
    reset();
    kept.current = null;
    idRef.current = null;
    setThreadId(null);
  }, [reset]);

  const remove = useCallback(
    async (id: string) => {
      try {
        await agentHistoryApi.remove(boardId, id);
        if (id === threadId) {
          startNew();
        }
        await refresh();
      } catch (e) {
        toast.error(
          e instanceof Error ? e.message : "Could not remove that chat"
        );
      }
    },
    [boardId, refresh, startNew, threadId]
  );

  return { open, opening, remove, startNew, threadId, threads };
};
