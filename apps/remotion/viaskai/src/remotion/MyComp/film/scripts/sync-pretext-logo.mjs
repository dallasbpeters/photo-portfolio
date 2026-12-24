// Copies the Pretex[t] kit's "Logo on Light" into public/pretext/, so the
// landing film's Pretext scenes show the kit's current logo. Runs before
// every render (npm run sync-logo).
import { writeFile } from "node:fs/promises";

const kit = await (
  await fetch("https://www.dallaspeters.com/api/brand-kits?guide=pretext")
).json();
const logo = kit.resolvedDoc.logos.find(
  (l) => l.label.toLowerCase() === "logo on light"
);
if (!logo) {
  throw new Error('The Pretext kit has no "Logo on Light".');
}
const svg = await (await fetch(logo.url)).text();
await writeFile(
  new URL("../public/pretext/logo-on-light.svg", import.meta.url),
  svg
);
console.log("Pretext logo:", logo.url.split("/").pop());
