// Bakes the Pretex[t] kit's current "Logo on Light" into src/pretextBaked.ts:
// the logo a render uses when it is given none (the Studio, a local render).
//   node scripts/sync-pretext-logo.mjs
import { writeFile } from "node:fs/promises";
import { pretextFromSvg } from "./pretextLogo.mjs";

const kit = await (
  await fetch("https://www.dallaspeters.com/api/brand-kits?guide=pretext")
).json();
const logo = kit.resolvedDoc.logos.find(
  (l) => l.label.toLowerCase() === "logo on light"
);
if (!logo) {
  throw new Error('The Pretext kit has no "Logo on Light".');
}
const data = pretextFromSvg(await (await fetch(logo.url)).text());
await writeFile(
  new URL("../src/pretextBaked.ts", import.meta.url),
  `// Written by scripts/sync-pretext-logo.mjs from the Pretex[t] kit's "${logo.label}". Don't edit.
export const PRETEXT: { d: string; kind: "bracket" | "mint" | "ink" }[] = ${JSON.stringify(data.PRETEXT)};
export const PRETEXT_VB = [${data.PRETEXT_VB}] as const;
export const PRETEXT_GROUP = ${JSON.stringify(data.PRETEXT_GROUP)};
`
);
console.log("Pretext logo baked:", logo.label, data.PRETEXT_GROUP);
