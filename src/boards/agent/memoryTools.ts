import { agentHistoryApi } from "../../services/agentHistoryService";

/**
 * The agent's remember and forget tools (config/canvasAgent.ts): its notes
 * about the board, kept on the server and read into every new conversation
 * (config/agentMemory.ts).
 */

export interface MemoryToolContext {
  boardId: string;
}

type Input = Record<string, unknown>;

const remember = async (ctx: MemoryToolContext, input: Input) => {
  if (typeof input.note !== "string" || !input.note.trim()) {
    throw new Error("note is required");
  }
  const { note } = await agentHistoryApi.remember(
    ctx.boardId,
    input.note,
    typeof input.replaces === "string" ? input.replaces : undefined
  );
  return { kept: note };
};

const forget = async (ctx: MemoryToolContext, input: Input) => {
  if (typeof input.noteId !== "string") {
    throw new Error("noteId is required");
  }
  const { removed } = await agentHistoryApi.forget(ctx.boardId, input.noteId);
  if (removed === 0) {
    throw new Error(`There is no note ${input.noteId}`);
  }
  return { removed: input.noteId };
};

export const MEMORY_TOOLS: Record<
  string,
  (ctx: MemoryToolContext, input: Input) => Promise<unknown>
> = { forget, remember };
