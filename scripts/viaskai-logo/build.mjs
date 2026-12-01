/**
 * Builds the animated viaskai logo from a local SVG, to try a redrawn logo
 * before it goes into the kit. The site builds the live one from the kit on
 * request (api/_lib/kitReveal.ts), so nothing here is deployed.
 *
 *   node scripts/viaskai-logo/build.mjs path/to/logo.svg > reveal.svg
 */
import { readFileSync } from "node:fs";
import { CLOUD_SPRITES } from "./clouds.mjs";
import { buildReveal } from "./reveal.mjs";

const [, , source] = process.argv;
if (!source) {
  process.stderr.write("Usage: build.mjs path/to/logo.svg > reveal.svg\n");
  process.exit(1);
}
process.stdout.write(buildReveal(readFileSync(source, "utf8"), CLOUD_SPRITES));
