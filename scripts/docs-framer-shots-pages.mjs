/**
 * The pieces of the docs screenshots that don't touch Framer or the disk:
 * where a picture goes on its page, and what a picture is made from.
 *
 * A page gets its picture once. After that the sync only replaces the image
 * file, so the caption and where the picture sits are Dallas's to change. A
 * page that no longer shows the file had its picture taken off or swapped by
 * hand, and it stays that way.
 */

import { createHash } from "node:crypto";

export const IMAGE_DIR = "images/framer";

const TITLE = /^title:\s*"([^"]*)"/m;
const SEE_IT = /^## See it$/m;
const UNPLACED =
  /<Note>\s*This component isn't placed anywhere[\s\S]*?<\/Note>/;
const HEADING = /^## /m;
const WIDGET = /^<ComponentCode \/>$/m;
const EMBEDDED = /src=(["'])data:image\/[^"']*\1/;
const NO_PICTURE = /\bno picture or write-up yet\b/g;

/** The address a page shows its picture from. */
export const shotSrc = (slug) => `/${IMAGE_DIR}/${slug}.webp`;

export const titleOf = (page, slug) => page.match(TITLE)?.[1] ?? slug;

/** Whether the page shows the picture the sync keeps for it. */
export const showsShot = (page, slug) => page.includes(shotSrc(slug));

const frame = (page, slug) => {
  const title = titleOf(page, slug);
  return [
    `<Frame caption=${JSON.stringify(`${title} in the viaskai Framer project.`)}>`,
    `  <img src="${shotSrc(slug)}" alt=${JSON.stringify(title)} />`,
    "</Frame>",
  ].join("\n");
};

/**
 * The page with its picture on it: in place of a picture that was pasted into
 * the page or of the note that said there was none, or in a section of its own
 * over the first heading.
 */
export const withShot = (page, slug) => {
  if (showsShot(page, slug)) {
    return page;
  }
  const worded = page.replace(NO_PICTURE, "no write-up yet");
  if (EMBEDDED.test(worded)) {
    return worded.replace(EMBEDDED, () => `src="${shotSrc(slug)}"`);
  }
  const shot = frame(worded, slug);
  if (UNPLACED.test(worded)) {
    return worded.replace(UNPLACED, () => shot);
  }
  if (SEE_IT.test(worded)) {
    return worded.replace(SEE_IT, () => `## See it\n\n${shot}`);
  }
  const at = worded.match(HEADING)?.index ?? worded.match(WIDGET)?.index;
  return at === undefined
    ? `${worded.trimEnd()}\n\n## See it\n\n${shot}\n`
    : `${worded.slice(0, at)}## See it\n\n${shot}\n\n${worded.slice(at)}`;
};

/** A short mark that changes when what the picture is made from does. */
export const markOf = (...parts) =>
  createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 16);

/**
 * Whether a page needs its picture taken: it has none yet (`taken` is what
 * the last one was made from), or it shows the sync's picture and the
 * component has changed since.
 */
export const needsShot = ({ hasFile, mark, page, slug, taken }) => {
  if (taken === undefined) {
    return true;
  }
  return showsShot(page, slug) && !(hasFile && taken.mark === mark);
};

/** Keys in order, so the file only changes where a picture did. */
export const shotsText = ({ targets, taken }) =>
  `${JSON.stringify(
    {
      taken: Object.fromEntries(
        Object.entries(taken).sort(([a], [b]) => a.localeCompare(b))
      ),
      targets,
    },
    null,
    2
  )}\n`;
