/**
 * When the kit sync runs (KitSync.tsx).
 *
 * The sync writes into the folder it watches: PDFs, pictures and its own
 * notes (.kit-sync*.json). Each write is a folder change, and a folder
 * change starts a sync, so without spacing it ran again every few seconds.
 * So:
 * - changes seen while a pass runs, and for SETTLE_MS after it, are its own
 *   writes (or the cloud drive copying them) and are ignored;
 * - a change waits QUIET_MS for the folder to go quiet, so saving ten files
 *   is one pass, not ten;
 * - a full pass runs every EVERY_MS for edits made on the web.
 */

export const EVERY_MS = 5 * 60_000;
export const SETTLE_MS = 15_000;
export const QUIET_MS = 4000;

export interface Pacer {
  /** A pass ended at this time. */
  ended: (at: number) => void;
  /** A pass started. */
  started: () => void;
  /** Whether a folder change seen at this time should start a pass. */
  wants: (at: number) => boolean;
}

export const pacer = (): Pacer => {
  let running = false;
  let endedAt = Number.NEGATIVE_INFINITY;
  return {
    ended: (at) => {
      running = false;
      endedAt = at;
    },
    started: () => {
      running = true;
    },
    wants: (at) => !running && at - endedAt >= SETTLE_MS,
  };
};

/**
 * Calls `run(key)` once a key has had no new call for `wait` ms. Each key
 * (a kit's folder) waits on its own.
 */
export const quietly = <K>(
  run: (key: K) => void,
  wait = QUIET_MS
): { call: (key: K) => void; stop: () => void } => {
  const timers = new Map<K, ReturnType<typeof setTimeout>>();
  return {
    call: (key) => {
      clearTimeout(timers.get(key));
      timers.set(
        key,
        setTimeout(() => {
          timers.delete(key);
          run(key);
        }, wait)
      );
    },
    stop: () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    },
  };
};
