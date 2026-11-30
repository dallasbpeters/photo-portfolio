/**
 * The canvas agent's memory of a board (db/patches/058).
 *
 * Short notes the agent keeps with its remember and forget tools: what the
 * board is for, what each frame or group holds, the brand decisions made on
 * it, what the owner likes and does not. They are read into every new
 * conversation on the board, so a new chat starts as an expert on the board
 * rather than from nothing.
 *
 * Shared by the endpoint, which stores and reads them, and the board, which
 * runs the tools. Dependency-free, like the rest of config/.
 */

export interface MemoryNote {
  /** When it was written or last changed, as an ISO date. */
  at: string;
  id: string;
  text: string;
}

/** A saved conversation, as the list of past chats shows it. */
export interface ThreadSummary {
  id: string;
  title: string;
  updatedAt: string;
}

/** The most notes a board keeps: enough to know it, short enough to send. */
export const MAX_NOTES = 80;
export const MAX_NOTE_CHARS = 500;
export const MAX_TITLE_CHARS = 80;
/** Past chats listed, newest first. */
export const MAX_THREADS_LISTED = 40;
/** Past chats named to the agent in each new conversation. */
export const RECENT_THREADS_IN_PROMPT = 8;

const ID = /^[\w-]{1,64}$/;

const clip = (value: unknown, max: number): string =>
  typeof value === "string"
    ? value.trim().replace(/\s+/g, " ").slice(0, max)
    : "";

/** Well-formed notes only, one per id, at most MAX_NOTES (the newest kept). */
export const cleanNotes = (raw: unknown): MemoryNote[] => {
  const byId = new Map<string, MemoryNote>();
  for (const entry of Array.isArray(raw) ? raw : []) {
    const e = (entry && typeof entry === "object" ? entry : {}) as Record<
      string,
      unknown
    >;
    const text = clip(e.text, MAX_NOTE_CHARS);
    const id = typeof e.id === "string" && ID.test(e.id) ? e.id : "";
    if (!(text && id)) {
      continue;
    }
    const at =
      typeof e.at === "string" && !Number.isNaN(Date.parse(e.at))
        ? e.at
        : new Date(0).toISOString();
    byId.set(id, { at, id, text });
  }
  return [...byId.values()].slice(-MAX_NOTES);
};

/**
 * The notes with one written: a new note, or `replaces` rewritten in place.
 * The oldest note goes when the board is full.
 */
export const withNote = (
  notes: MemoryNote[],
  text: string,
  id: string,
  now: string,
  replaces?: string
): MemoryNote[] => {
  const words = clip(text, MAX_NOTE_CHARS);
  if (!words) {
    throw new Error("A note needs words");
  }
  if (replaces) {
    if (!notes.some((n) => n.id === replaces)) {
      throw new Error(`There is no note ${replaces} to replace`);
    }
    return notes.map((n) =>
      n.id === replaces ? { at: now, id: n.id, text: words } : n
    );
  }
  return [...notes, { at: now, id, text: words }].slice(-MAX_NOTES);
};

/** A conversation's name: its first words from the person, clipped. */
export const titleOf = (messages: unknown): string => {
  for (const m of Array.isArray(messages) ? messages : []) {
    const msg = (m ?? {}) as { parts?: unknown; role?: unknown };
    if (msg.role !== "user" || !Array.isArray(msg.parts)) {
      continue;
    }
    const text = msg.parts
      .map((p) => {
        const part = (p ?? {}) as { text?: unknown; type?: unknown };
        return part.type === "text" && typeof part.text === "string"
          ? part.text
          : "";
      })
      .join(" ");
    const title = clip(text, MAX_TITLE_CHARS);
    if (title) {
      return title;
    }
  }
  return "Untitled chat";
};

/**
 * What the agent is told it already knows about the board: its notes, and
 * the names of the last few conversations. Empty when there is nothing yet.
 */
export const memoryPrompt = (
  notes: MemoryNote[],
  threads: ThreadSummary[]
): string => {
  const lines: string[] = [];
  if (notes.length > 0) {
    lines.push(
      "What you remember about this board, from earlier conversations (note id: note). Trust it, but check the board when a note and the board disagree, and fix the note:"
    );
    for (const n of notes) {
      lines.push(`- ${n.id}: ${n.text}`);
    }
  } else {
    lines.push(
      "You have no notes about this board yet. Read it, and remember what you learn."
    );
  }
  const recent = threads.slice(0, RECENT_THREADS_IN_PROMPT);
  if (recent.length > 0) {
    lines.push("", "Earlier conversations on this board, newest first:");
    for (const t of recent) {
      lines.push(`- ${t.updatedAt.slice(0, 10)}: ${t.title}`);
    }
  }
  return lines.join("\n");
};
