/**
 * Builds public/brand/viaskai-reveal.svg from the viaskai brand kit's main
 * logo: the first SVG logo in the kit that is not this animated one and not
 * one for dark grounds. Sort the kit's logos to choose it.
 *
 * Plain Node, no dependencies, so the scheduled workflow
 * (.github/workflows/viaskai-logo.yml) runs it without installing the app.
 * Writes the file only when it changed, and says so on GITHUB_OUTPUT.
 *
 *   node --env-file=.env.local scripts/viaskai-logo/build.mjs
 *   node scripts/viaskai-logo/build.mjs --source path/to/logo.svg
 */
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildReveal } from "./reveal.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(ROOT, "public/brand/viaskai-reveal.svg");
const ORIGIN = process.env.DOCS_FEED_ORIGIN ?? "https://www.dallaspeters.com";
const KIT = process.env.VIASKAI_KIT_SLUG ?? "viaskai";
const SVG = /\.svg(?:$|\?)/i;
/** As the Pretext app and the docs pick a dark-ground logo. */
const ON_DARK = /on[ -]?dark|white|reverse|knock/i;
const SELF = /viaskai-reveal\.svg/;

const sprites = Object.fromEntries(
  ["cloud-sprite", "cloud-sprite-2", "cloud-sprite-8"].map((name) => [
    name,
    `data:image/webp;base64,${readFileSync(
      path.join(import.meta.dirname, "clouds", `${name}.webp`)
    ).toString("base64")}`,
  ])
);

/** The kit's main logo, as the feed lists it. */
export const mainLogo = (logos) =>
  logos.find(
    (logo) =>
      SVG.test(logo.url ?? "") &&
      !SELF.test(logo.url) &&
      !ON_DARK.test(`${logo.label} ${logo.url}`)
  ) ?? null;

const fetchText = async (url, headers = {}) => {
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`${url} returned HTTP ${response.status}`);
  }
  return await response.text();
};

const sourceSvg = async () => {
  const at = process.argv.indexOf("--source");
  if (at !== -1) {
    return readFileSync(process.argv[at + 1], "utf8");
  }
  // The feed is not public: it carries client work under NDA.
  const feed = JSON.parse(
    await fetchText(
      `${ORIGIN}/api/brand-kits?docs=components&build=${Date.now()}`,
      { "x-docs-feed-key": process.env.DOCS_FEED_KEY ?? "" }
    )
  );
  const kit = (feed.kits ?? []).find((k) => k.slug === KIT);
  if (!kit) {
    throw new Error(`No kit "${KIT}" in the feed`);
  }
  const logo = mainLogo(kit.logos ?? []);
  if (!logo) {
    throw new Error(`Kit "${KIT}" has no SVG logo for light grounds`);
  }
  process.stdout.write(`Building from "${logo.label}" (${logo.url})\n`);
  return await fetchText(logo.url);
};

const svg = buildReveal(await sourceSvg(), sprites);
let saved = "";
try {
  saved = readFileSync(OUT, "utf8");
} catch (error) {
  if (error.code !== "ENOENT") {
    throw error;
  }
}
const changed = saved !== svg;
if (changed) {
  writeFileSync(OUT, svg);
}
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
}
process.stdout.write(
  changed
    ? `Wrote ${OUT} (${svg.length} bytes)\n`
    : "The animated logo is current.\n"
);
