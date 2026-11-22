import { useCallback, useRef } from "react";

/**
 * One write at a time, in the order they were asked for.
 *
 * The server keeps whichever write arrives last, and a large review saves
 * slowly, a cold first request more slowly still. Two saves in flight at
 * once could land out of order and leave the older draft stored: a note
 * typed a moment ago gone on the next reload, with nothing to say so.
 *
 * A write that fails does not hold up the ones behind it.
 */
export function useWritesInOrder() {
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  return useCallback(<T>(write: () => Promise<T>): Promise<T> => {
    const next = writes.current.then(write);
    writes.current = next.catch(() => undefined);
    return next;
  }, []);
}
