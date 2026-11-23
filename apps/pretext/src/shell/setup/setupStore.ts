import { useSyncExternalStore } from "react";
import { useProjects } from "../../navigation";
import type { Answers } from "./setupScript";

/**
 * Where the setup stands, kept in this browser per account, so it can be
 * left on any page and continued later from the same question.
 */

export interface SetupProgress {
  answers: Answers;
  /** The panel is open (it stays open across pages until closed). */
  open: boolean;
  /** Started and not yet finished: the launcher shows while this is true. */
  started: boolean;
}

const EMPTY: SetupProgress = { answers: {}, open: false, started: false };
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
      value = { ...EMPTY, ...(JSON.parse(raw) as Partial<SetupProgress>) };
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
    answer: (id: string, value: unknown) =>
      set((p) => ({ ...p, answers: { ...p.answers, [id]: value } })),
    /** Back to a step: it and everything after it are asked again. */
    back: (ids: readonly string[]) =>
      set((p) => ({
        ...p,
        answers: Object.fromEntries(
          Object.entries(p.answers).filter(([id]) => !ids.includes(id))
        ) as Answers,
      })),
    /** Starts a setup, or carries on with the one under way; panel closed. */
    begin: () => set((p) => ({ ...p, open: false, started: true })),
    finish: () => write(accountId, EMPTY),
    setOpen: (open: boolean) =>
      set((p) => ({ ...p, open, started: p.started || open })),
  };
}
