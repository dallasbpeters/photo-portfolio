import { access, rename } from "node:fs/promises";
import path from "node:path";

/**
 * Kit sync's file names (kitSync.mjs): the clean name the sync gives a
 * file, and the folder's names made clean, so the Mac and the kit agree.
 * Its own file so it can be tested without Electron. The page side keeps
 * the same rule (src/boards/brand/kitSync/plan.ts safeName).
 */

const UNSAFE = /[^\p{L}\p{N} ._()&'+,-]+/gu;
const SPACES = /\s+/g;
const LEADING_DOTS = /^\.+/;

/** A name as a plain file or folder name: no slashes, no leading dots. */
export const safeName = (name) =>
  String(name ?? "")
    .replace(UNSAFE, " ")
    .replace(SPACES, " ")
    .trim()
    .replace(LEADING_DOTS, "")
    .slice(0, 120) || "Untitled";

/**
 * The folder's file names, each one the sync can't use as it is (brackets,
 * slashes, an emoji) renamed to its clean name (safeName), the name the
 * sync gives a file it downloads: so the Mac and the kit agree on it. A
 * name whose clean form is taken is left as it is.
 */
const there = async (file) => {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
};

export const cleanNames = async (dir, names) => {
  const taken = new Set(names);
  const out = [];
  for (const name of names) {
    const clean = safeName(name);
    if (clean === name || taken.has(clean)) {
      out.push(name);
      continue;
    }
    try {
      // Never over a file that is there, listed or not.
      // biome-ignore lint/performance/noAwaitInLoops: one rename at a time, each checked against the last
      if (await there(path.join(dir, clean))) {
        out.push(name);
        continue;
      }
      await rename(path.join(dir, name), path.join(dir, clean));
      taken.delete(name);
      taken.add(clean);
      out.push(clean);
    } catch {
      out.push(name);
    }
  }
  return out;
};
