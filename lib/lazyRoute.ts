import { lazy } from "react";
import posthog from "./posthog";

/**
 * A route's code, loaded so that a deploy cannot strand an open tab.
 *
 * Every build renames its chunks by content hash, and the production domain
 * only serves the newest build's files. A tab opened before a deploy still
 * holds the old entry, so its next lazy route asks for a chunk that is no
 * longer there, the import rejects, and with no boundary above the routes the
 * whole app unmounts to a blank page. A reload fetches the current entry and
 * the route loads — which is what the operator was doing by hand.
 *
 * So: one immediate retry, for a network blip, then a reload. Route chunks
 * only, where the previous page has already gone and a reload costs nothing;
 * a lazy piece inside an editor could take unsaved work with it.
 */

const RELOAD_KEY = "chunk-reload-at";

/**
 * Long enough to cover the reload itself and the route's second attempt. A
 * failure inside it means reloading did not help, and reloading again would
 * only loop.
 */
const RELOAD_WINDOW_MS = 10_000;

const readReloadedAt = (): number | null => {
  try {
    const raw = sessionStorage.getItem(RELOAD_KEY);
    return raw === null ? null : Number(raw);
  } catch {
    return null;
  }
};

const writeReloadedAt = (value: number | null): void => {
  try {
    if (value === null) {
      sessionStorage.removeItem(RELOAD_KEY);
    } else {
      sessionStorage.setItem(RELOAD_KEY, String(value));
    }
  } catch {
    // Storage blocked: without the marker the loop guard cannot hold, but
    // the reload below is then skipped too, so the worst case is today's.
  }
};

const storageWorks = (): boolean => {
  writeReloadedAt(0);
  const works = readReloadedAt() === 0;
  writeReloadedAt(null);
  return works;
};

/** Never settles: Suspense keeps its blank fallback up until the page goes. */
const pending = new Promise<never>(() => undefined);

/**
 * What a browser says when a chunk a deploy removed is asked for: Chrome,
 * Firefox, Safari, and Vite's CSS preload, in that order.
 */
const STALE_CHUNK =
  /dynamically imported module|Importing a module script failed|Unable to preload CSS|Failed to load module script|Loading chunk .* failed|Failed to load chunk/i;

export const isStaleChunkError = (error: unknown): boolean =>
  error instanceof Error &&
  (error.name === "ChunkLoadError" || STALE_CHUNK.test(error.message));

/**
 * Reloads for the current build, unless it did so moments ago (reloading
 * again would only loop) or the marker can't be kept. True when it reloads.
 */
export const reloadOnce = (
  reload: () => void = () => window.location.reload()
): boolean => {
  const reloadedAt = readReloadedAt();
  const reloadedJustNow =
    reloadedAt !== null && Date.now() - reloadedAt < RELOAD_WINDOW_MS;
  if (reloadedJustNow || !storageWorks()) {
    return false;
  }
  writeReloadedAt(Date.now());
  reload();
  return true;
};

export const loadChunk = async <T>(
  load: () => Promise<T>,
  reload: () => void = () => window.location.reload()
): Promise<T> => {
  try {
    const loaded = await load().catch(load);
    const reloadedAt = readReloadedAt();
    if (reloadedAt !== null) {
      writeReloadedAt(null);
      posthog.capture("stale_chunk_reloaded", {
        recovery_ms: Date.now() - reloadedAt,
      });
    }
    return loaded;
  } catch (error) {
    if (!reloadOnce(reload)) {
      throw error;
    }
    return pending;
  }
};

/** `lazy`, for a route: see `loadChunk`. */
export const lazyRoute: typeof lazy = (load) => lazy(() => loadChunk(load));
