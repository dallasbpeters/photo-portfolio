/**
 * Brings the film's logo up to the brand kit's: fetches the kit's main logo
 * from its public brand guide, splits it the way the site's animated logo
 * does (reveal.mjs: two brackets, then v-i-a and s-k-a-i), fits it into the
 * film's 642 × 190 logo frame, and writes src/logoData.ts with the shapes and
 * where the caret, the sky and the cursor go. Run before every render
 * (npm run render), so a new logo in the kit is in the next film.
 *
 *   node scripts/sync-logo.mjs            the viaskai kit
 *   GUIDE=other node scripts/sync-logo.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
import { fitLogo } from "./fitLogo.mjs";

const SITE = process.env.SITE ?? "https://www.dallaspeters.com";
const GUIDE = process.env.GUIDE ?? "viaskai";
const DATA = new URL("../src/logoBaked.ts", import.meta.url);

const SVG_FILE = /\.svg(?:$|[?#])/i;
const ON_DARK = /on[ -]?dark|white|reverse|knock/i;
const SELF = /-reveal\.svg/;
const CLOUDS_LINE = /^export const CLOUDS[\s\S]*$/m;

const CHOSEN = new Set(["light", "both"]);

/**
 * The kit's light-ground SVG logos: the one chosen for a light ground first
 * (config/logoSet.ts), then the rest in the kit's order, guessed by name.
 */
const lightLogos = (logos) => {
  const chosen = logos.filter(
    (logo) => SVG_FILE.test(logo.url) && CHOSEN.has(logo.chosenFor)
  );
  return [...chosen, ...guessedLight(logos).filter((l) => !chosen.includes(l))];
};

/** Light-ground logos guessed from their names (api/_lib/kitReveal.ts). */
const guessedLight = (logos) =>
  logos.filter(
    (logo) =>
      SVG_FILE.test(logo.url) &&
      !SELF.test(logo.url) &&
      !ON_DARK.test(`${logo.label} ${logo.url}`)
  );

const get = async (url, as) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) {
    throw new Error(`${url} answered HTTP ${res.status}`);
  }
  return as === "json" ? res.json() : res.text();
};

// A guide that is private or down keeps the logo already in src/logoBaked.ts,
// so a deploy does not fail over it.
let kit;
try {
  kit = await get(
    `${SITE}/api/brand-kits?guide=${encodeURIComponent(GUIDE)}`,
    "json"
  );
} catch (error) {
  console.warn(
    `Logo not synced, the one in src/logoBaked.ts stays: ${error.message}`
  );
  process.exit(0);
}
// The first light-ground logo with the [via]skai shape: two brackets and
// seven letters. Other logos (an avatar, an icon) are passed over.
let logo;
let fitted;
for (const candidate of lightLogos(kit.resolvedDoc?.logos ?? [])) {
  try {
    fitted = fitLogo(await get(candidate.url));
    logo = candidate;
    break;
  } catch {
    // Not the wordmark's shape; try the next.
  }
}
if (!(logo && fitted)) {
  throw new Error(
    `The ${GUIDE} kit has no SVG logo with two brackets and seven letters`
  );
}

const old = await readFile(DATA, "utf8");
const clouds = old.match(CLOUDS_LINE)?.[0];
if (!clouds) {
  throw new Error("src/logoBaked.ts lost its CLOUDS line");
}
await writeFile(
  DATA,
  `// Written by scripts/sync-logo.mjs from the ${GUIDE} kit's "${logo.label}". Don't edit.
// The logo a render uses when it is given none (src/logoData.ts).
export const BRACKETS=${JSON.stringify(fitted.BRACKETS)};
export const VIA=${JSON.stringify(fitted.VIA)};
export const SKAI=${JSON.stringify(fitted.SKAI)};
/** Fits the kit's logo into the film's 642 x 190 logo frame. */
export const FIT=${JSON.stringify(fitted.FIT)};
export const FIT_TRANSFORM=\`translate(\${FIT.tx} \${FIT.ty}) scale(\${FIT.s})\`;
export const LAYOUT=${JSON.stringify(fitted.LAYOUT)};
export const MINT=${JSON.stringify(fitted.MINT)};
${clouds}`
);
console.log(
  `Logo synced from ${GUIDE}: "${logo.label}" (${fitted.VIA.length + fitted.SKAI.length} letters).`
);
