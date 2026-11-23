import { createHash, timingSafeEqual } from "node:crypto";

/**
 * The components feed (/api/brand-kits?docs=components) carries client work
 * under NDA, so it is not public. Its readers — the docs script, the docs
 * workflow and the Pretext app — send DOCS_FEED_KEY in this header.
 */
export const DOCS_FEED_HEADER = "x-docs-feed-key";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Whether the request carries the feed key. False when no key is set. */
export const hasDocsFeedKey = (
  presented: string | string[] | undefined
): boolean => {
  const expected = process.env.DOCS_FEED_KEY?.trim();
  const given = Array.isArray(presented) ? presented[0] : presented;
  if (!(expected && given)) {
    return false;
  }
  return timingSafeEqual(digest(given.trim()), digest(expected));
};
