/**
 * Saves the kit with the build: its stylesheet (public/brand/unruly-kit.css),
 * what the app falls back to when the live kit can't be read, and its logo
 * as a React component (src/components/kit/SavedKitLogo.tsx). Never fails the
 * build: without the feed, the copies already saved stay.
 *
 *   node scripts/sync-kit.ts
 */
import { readFile, writeFile } from "node:fs/promises";
import { FEED, kitCss, kitFrom, kitLogo } from "../src/lib/kitCss.ts";
import { svgToComponent } from "../src/lib/svgToJsx.ts";

const SAVED = new URL("../public/brand/unruly-kit.css", import.meta.url);
const LOGO_COMPONENT = new URL(
  "../src/components/kit/SavedKitLogo.tsx",
  import.meta.url
);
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
  const kit = kitFrom(await res.json());
  const css = kitCss(kit);
  await writeFile(SAVED, css);
  console.log(`Saved the Unruly Authors kit (${css.length} bytes).`);
  // The main logo as a React component, drawn inline (src/lib/svgToJsx.ts):
  // what KitLogo shows when the live kit can't be read.
  const logo = kitLogo(kit);
  if (logo) {
    const svg = await (
      await fetch(logo, { signal: AbortSignal.timeout(8000) })
    ).text();
    await writeFile(
      LOGO_COMPONENT,
      svgToComponent(svg, { from: `the ${kit.name} brand kit`, name: kit.name })
    );
    console.log("Wrote the kit's logo as src/components/kit/SavedKitLogo.tsx.");
  }
} catch (error) {
  console.warn(
    `Kept the saved kit: ${error instanceof Error ? error.message : error}`
  );
}
