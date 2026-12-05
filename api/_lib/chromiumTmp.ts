import { readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Clears what earlier browsers left in a warm function's /tmp.
 *
 * Playwright gives each browser a profile folder in /tmp and deletes it on
 * close, and Chromium (with --disable-dev-shm-usage) keeps its shared memory
 * there too. A request that times out, or a browser that crashes, never gets
 * to clean up, and Vercel keeps the instance (and its 512 MB /tmp) for the
 * next request. Once /tmp is full, every new browser dies on its first page:
 * "Target page, context or browser has been closed", then 60 s timeouts.
 *
 * Only entries older than the longest a browser can live are removed, so a
 * browser another request is still running keeps its files.
 */

/** Longer than any function that opens a browser may run (audit: 800 s). */
export const STALE_AFTER_MS = 15 * 60 * 1000;

const LEFTOVER = /^(playwright_chromiumdev_profile-|\.org\.chromium\.Chromium\.)/;

export const clearStaleChromiumTmp = async (
  dir: string = tmpdir(),
  now: number = Date.now()
): Promise<number> => {
  const names = await readdir(dir).catch(() => [] as string[]);
  const removed = await Promise.all(
    names
      .filter((name) => LEFTOVER.test(name))
      .map(async (name) => {
        const path = join(dir, name);
        try {
          const { mtimeMs } = await stat(path);
          if (now - mtimeMs < STALE_AFTER_MS) {
            return false;
          }
          await rm(path, { force: true, recursive: true });
          return true;
        } catch {
          return false;
        }
      })
  );
  return removed.filter(Boolean).length;
};
