import { and, desc, eq } from "drizzle-orm";
import {
  cleanNotes,
  MAX_THREADS_LISTED,
  type MemoryNote,
  type ThreadSummary,
  titleOf,
} from "../../config/agentMemory.js";
import { MAX_CONVERSATION_BYTES } from "../../config/canvasAgent.js";
import { getDb, schema } from "./orm.js";

/**
 * The canvas agent's memory of a board and its saved conversations
 * (db/patches/058), for the owner only.
 */

const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && UUID.test(value);

export const readMemory = async (boardId: string): Promise<MemoryNote[]> => {
  const [row] = await getDb()
    .select({ notes: schema.boardAgentMemory.notes })
    .from(schema.boardAgentMemory)
    .where(eq(schema.boardAgentMemory.boardId, boardId))
    .limit(1);
  return cleanNotes(row?.notes);
};

export const writeMemory = async (
  boardId: string,
  notes: MemoryNote[]
): Promise<void> => {
  const clean = cleanNotes(notes);
  await getDb()
    .insert(schema.boardAgentMemory)
    .values({ boardId, notes: clean, updatedAt: new Date() })
    .onConflictDoUpdate({
      set: { notes: clean, updatedAt: new Date() },
      target: schema.boardAgentMemory.boardId,
    });
};

export const listThreads = async (
  boardId: string
): Promise<ThreadSummary[]> => {
  const rows = await getDb()
    .select({
      id: schema.boardAgentThreads.id,
      title: schema.boardAgentThreads.title,
      updatedAt: schema.boardAgentThreads.updatedAt,
    })
    .from(schema.boardAgentThreads)
    .where(eq(schema.boardAgentThreads.boardId, boardId))
    .orderBy(desc(schema.boardAgentThreads.updatedAt))
    .limit(MAX_THREADS_LISTED);
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    updatedAt: r.updatedAt.toISOString(),
  }));
};

export const readThread = async (boardId: string, id: string) => {
  const [row] = await getDb()
    .select({
      id: schema.boardAgentThreads.id,
      messages: schema.boardAgentThreads.messages,
      title: schema.boardAgentThreads.title,
    })
    .from(schema.boardAgentThreads)
    .where(
      and(
        eq(schema.boardAgentThreads.boardId, boardId),
        eq(schema.boardAgentThreads.id, id)
      )
    )
    .limit(1);
  return row ?? null;
};

/** Why a conversation will not be kept, or null if it will. */
export const threadProblem = (messages: unknown): string | null => {
  if (!Array.isArray(messages) || messages.length === 0) {
    return "Nothing to keep";
  }
  if (JSON.stringify(messages).length > MAX_CONVERSATION_BYTES) {
    return "This conversation is too long to keep";
  }
  return null;
};

/** Keeps a conversation: the one with this id, or a new one. Its id. */
export const saveThread = async (
  boardId: string,
  id: string | null,
  messages: unknown[]
): Promise<string> => {
  const title = titleOf(messages);
  const db = getDb();
  if (id) {
    const updated = await db
      .update(schema.boardAgentThreads)
      .set({ messages, title, updatedAt: new Date() })
      .where(
        and(
          eq(schema.boardAgentThreads.boardId, boardId),
          eq(schema.boardAgentThreads.id, id)
        )
      )
      .returning({ id: schema.boardAgentThreads.id });
    if (updated[0]) {
      return updated[0].id;
    }
  }
  const [made] = await db
    .insert(schema.boardAgentThreads)
    .values({ boardId, messages, title, ...(id ? { id } : {}) })
    .returning({ id: schema.boardAgentThreads.id });
  if (!made) {
    throw new Error("The conversation could not be kept");
  }
  return made.id;
};

export const deleteThread = async (
  boardId: string,
  id: string
): Promise<void> => {
  await getDb()
    .delete(schema.boardAgentThreads)
    .where(
      and(
        eq(schema.boardAgentThreads.boardId, boardId),
        eq(schema.boardAgentThreads.id, id)
      )
    );
};
