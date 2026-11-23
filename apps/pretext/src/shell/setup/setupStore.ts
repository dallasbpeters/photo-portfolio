import type { UIMessage } from "ai";
import { useSyncExternalStore } from "react";
import { useProjects } from "../../navigation";
import { answersFrom, messagesFrom, reopen } from "./setupMessages";
import type { Answers } from "./setupScript";

/**
 * Where the setup stands, kept in this browser per account, so it can be
 * left on any page and continued later from the same question.
 */

export interface SetupProgress {
  /** The conversation; the answers are read out of it (setupMessages). */
  messages: UIMessage[];
  /** The panel is open (it stays open across pages until closed). */
  open: boolean;
  /**
   * Counts changes made outside the chat (Change, finish), so an open chat
   * knows to take the stored conversation over its own.
   */
  revision: number;
  /** Started and not yet finished: the launcher shows while this is true. */
  started: boolean;
}

const EMPTY: SetupProgress = {
  messages: [],
  open: false,
  revision: 0,
  started: false,
};
const listeners = new Set<() => void>();
const cache = new Map<string, SetupProgress>();

const keyFor = (accountId: string) => `pretext-setup:${accountId}`;

function read(accountId: string): SetupProgress {
  const cached = cache.get(accountId);
  if (cached) {
    return cached;
  }
  let value = EMPTY;
  try {
    const raw = localStorage.getItem(keyFor(accountId));
    if (raw) {
      const saved = JSON.parse(raw) as Partial<SetupProgress> & {
        answers?: Answers;
      };
      // Saved before the chat kept messages: rebuild them from the answers.
      const { answers, messages, ...rest } = saved;
      value = {
        ...EMPTY,
        ...rest,
        messages: messages ?? messagesFrom(answers ?? {}),
      };
    }
  } catch {
    // Unreadable: start again.
  }
  cache.set(accountId, value);
  return value;
}

function write(accountId: string, next: SetupProgress) {
  cache.set(accountId, next);
  try {
    localStorage.setItem(keyFor(accountId), JSON.stringify(next));
  } catch {
    // Storage unavailable: progress lasts for this page only.
  }
  for (const listener of listeners) {
    listener();
  }
}

export function useSetup() {
  const { accountId } = useProjects();
  const progress = useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => read(accountId)
  );
  const set = (change: (current: SetupProgress) => SetupProgress) =>
    write(accountId, change(read(accountId)));
  return {
    ...progress,
    answers: answersFrom(progress.messages),
    /** Back to a step: it and everything after it are asked again. */
    back: (stepId: string) =>
      set((p) => ({
        ...p,
        messages: reopen(p.messages, stepId),
        revision: p.revision + 1,
      })),
    /** Starts a setup, or carries on with the one under way; panel closed. */
    begin: () => set((p) => ({ ...p, open: false, started: true })),
    finish: () => set((p) => ({ ...EMPTY, revision: p.revision + 1 })),
    /** The chat keeps its conversation here as it settles. */
    keep: (messages: UIMessage[]) => set((p) => ({ ...p, messages })),
    setOpen: (open: boolean) =>
      set((p) => ({ ...p, open, started: p.started || open })),
  };
}
