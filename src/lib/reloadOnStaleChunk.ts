/**
 * Reloads the page once when a lazy chunk from an older deploy is gone.
 *
 * Every deploy renames the hashed chunks. A tab opened before it still asks for
 * the old names (AdminPage-CYEd14Tg.js), gets a 404, and the route throws
 * "Failed to fetch dynamically imported module". A reload fetches the new HTML
 * (navigations are network first in sw.js), which names the new chunks.
 *
 * At most one reload per window, so a chunk that is really broken surfaces its
 * error instead of reloading forever.
 */
const STORAGE_KEY = "stale-chunk-reload-at";
const RETRY_WINDOW_MS = 10_000;

interface StaleChunkDeps {
  now: () => number;
  reload: () => void;
  storage: Pick<Storage, "getItem" | "setItem"> | undefined;
}

const readLast = (storage: StaleChunkDeps["storage"]): number => {
  try {
    return Number(storage?.getItem(STORAGE_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
};

/** Returns true when it reloaded and swallowed the error. */
export const handleStaleChunk = (event: Event, deps: StaleChunkDeps): boolean => {
  const now = deps.now();
  if (now - readLast(deps.storage) < RETRY_WINDOW_MS) {
    return false;
  }
  try {
    deps.storage?.setItem(STORAGE_KEY, String(now));
  } catch {
    // Without storage the window guard is lost; reloading once is still right.
  }
  event.preventDefault();
  deps.reload();
  return true;
};

const sessionStore = (): Storage | undefined => {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
};

export const reloadOnStaleChunk = (): void => {
  if (typeof window === "undefined") {
    return;
  }
  window.addEventListener("vite:preloadError", (event) => {
    handleStaleChunk(event, {
      now: Date.now,
      reload: () => window.location.reload(),
      storage: sessionStore(),
    });
  });
};
