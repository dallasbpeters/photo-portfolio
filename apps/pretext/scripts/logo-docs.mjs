/**
 * Writes the Pretex[t] Logo's page on both docs sites (the Components tab of
 * docs/site, and docs/components-site), from the kit's own Logo.tsx and
 * Logo.css: a live preview on light and dark grounds, then the React and
 * CSS to copy. A hand-written page as far as scripts/docs-components.mjs is
 * concerned, so it keeps it and lists it under "Code components".
 *
 *   node apps/pretext/scripts/logo-docs.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const KIT = path.join(ROOT, "apps/pretext/src/kit");
const SITES = ["docs/site", "docs/components-site"];

const tsx = readFileSync(path.join(KIT, "Logo.tsx"), "utf8");
const css = readFileSync(path.join(KIT, "Logo.css"), "utf8");

const PATH = /\{\s*d:\s*"([^"]+)",\s*tone:\s*"(ink|accent)",?\s*\}/g;
const paths = [...tsx.matchAll(PATH)].map(([, d, tone]) => ({ d, tone }));
if (paths.length === 0) {
  throw new Error("No paths found in Logo.tsx");
}

const INK = { dark: "#f9f8f2", light: "#2c312b" };
const ACCENT = "#00ab8b";

const page = `---
title: "Pretex[t] logo"
description: "The wordmark as a React component: drawn inline, its ink following the theme."
---

export const PretextLogo = ({ ink, height = 48 }) => (
  <svg
    aria-label="Pretex[t]"
    height={height}
    role="img"
    viewBox="0 0 1636 423"
    width={Math.round((height * 1636) / 423)}
    xmlns="http://www.w3.org/2000/svg"
  >
${paths
  .map(
    (p) =>
      `    <path d="${p.d}" fill={${p.tone === "accent" ? `"${ACCENT}"` : "ink"}} />`
  )
  .join("\n")}
  </svg>
);

<div style={{ display: "grid", gap: "16px", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
  <div style={{ background: "#f9f8f2", borderRadius: "8px", padding: "32px", display: "grid", placeItems: "center" }}>
    <PretextLogo ink="${INK.light}" />
  </div>
  <div style={{ background: "#1d1c1a", borderRadius: "8px", padding: "32px", display: "grid", placeItems: "center" }}>
    <PretextLogo ink="${INK.dark}" />
  </div>
</div>

## Usage

\`\`\`tsx
import { Logo } from "./kit/Logo";

<Logo />                    // follows the theme
<Logo tone="on-dark" />     // light ink, for a surface that is always dark
<Logo height={64} title="Pretex[t] home" />
\`\`\`

| Prop | Type | Default | |
| --- | --- | --- | --- |
| \`height\` | \`number\` | \`32\` | Height in CSS pixels; the width follows the artwork (1636 : 423). |
| \`tone\` | \`"auto" \\| "on-light" \\| "on-dark"\` | \`"auto"\` | \`auto\` follows \`data-theme\` on \`<html>\`; the others fix the ink. |
| \`title\` | \`string\` | \`"Pretex[t]"\` | The accessible name. |

"pre" is ink (${INK.light} on light, ${INK.dark} on dark); "tex[t]" is the brand green, ${ACCENT}, on both.

## Code

<CodeGroup>

\`\`\`tsx Logo.tsx
${tsx.trimEnd()}
\`\`\`

\`\`\`css Logo.css
${css.trimEnd()}
\`\`\`

</CodeGroup>
`;

for (const site of SITES) {
  writeFileSync(path.join(ROOT, site, "components", "pretext-logo.mdx"), page);
}
console.log(`Wrote the logo page to ${SITES.join(" and ")}.`);
