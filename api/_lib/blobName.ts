/**
 * A readable file name for a generated picture: the prompt's first words and
 * the day it was made, as in `a-photo-of-a-red-barn-12-29-2026`.
 *
 * It used to be a bare UUID, so a picture saved or dragged off the board was
 * a long string that said nothing about what it was or when it was made.
 * The store still adds its own short random suffix, so two pictures from the
 * same prompt on the same day do not overwrite each other.
 */

const MAX_WORDS = 8;
const MAX_SLUG = 60;
const NOT_SLUG = /[^a-z0-9]+/g;
const EDGE_DASHES = /^-+|-+$/g;

const slugOf = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(NOT_SLUG, " ")
    .trim()
    .split(" ")
    .slice(0, MAX_WORDS)
    .join("-")
    .slice(0, MAX_SLUG)
    .replace(EDGE_DASHES, "");

/** MM-DD-YYYY, in UTC so it does not depend on where the function runs. */
const dateOf = (when: Date): string => {
  const mm = String(when.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(when.getUTCDate()).padStart(2, "0");
  return `${mm}-${dd}-${when.getUTCFullYear()}`;
};

/** The file name, without folder or extension. */
export const blobStem = (prompt: string, when = new Date()): string =>
  `${slugOf(prompt) || "image"}-${dateOf(when)}`;
