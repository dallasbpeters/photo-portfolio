/**
 * Saves the kit's stylesheet with the build (public/brand/unruly-kit.css):
 * what the app falls back to when the live kit can't be read. Never fails
 * the build: without the feed, the copy already saved stays.
 *
 *   node scripts/sync-kit.ts
 */
import { readFile, writeFile } from "node:fs/promises";
import { FEED, kitCss, kitFrom } from "../src/lib/kitCss.ts";

const SAVED = new URL("../public/brand/unruly-kit.css", import.meta.url);
const KEY_LINE = /^DOCS_FEED_KEY=(.*)$/m;
const QUOTES = /^["']|["']$/g;

const feedKey = async () => {
  if (process.env.DOCS_FEED_KEY) {
    return process.env.DOCS_FEED_KEY;
  }
  const local = await readFile(
    new URL("../.env.local", import.meta.url),
    "utf8"
  ).catch(() => "");
  return (local.match(KEY_LINE)?.[1] ?? "").replace(QUOTES, "").trim();
};

try {
  const res = await fetch(FEED, {
    headers: { "x-docs-feed-key": await feedKey() },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`the feed answered ${res.status}`);
  }
  const css = kitCss(kitFrom(await res.json()));
  await writeFile(SAVED, css);
  console.log(`Saved the Unruly Authors kit (${css.length} bytes).`);
} catch (error) {
  console.warn(
    `Kept the saved kit: ${error instanceof Error ? error.message : error}`
  );
}
