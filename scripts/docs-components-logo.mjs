/**
 * A kit's logo as a page of its own beside its components: the kit's SVG
 * logos on a light and a dark ground, then a React component to copy that
 * draws them. Written from the feed with the component pages, so changing a
 * logo in the kit changes this page on the next run, as a style change does.
 */

/** A logo for dark grounds, by its label or file name (as the Pretext app picks). */
const ON_DARK = /on[ -]?dark|white|reverse|knock/i;
const SVG = /\.svg(?:$|\?)/i;

/** The kit's light-ground and dark-ground SVG logos; null with none. */
export const kitLogos = (kit) => {
  const svgs = (kit.logos ?? []).filter((logo) => SVG.test(logo.url ?? ""));
  const dark = (logo) => ON_DARK.test(`${logo.label} ${logo.url}`);
  const onLight = svgs.find((logo) => !dark(logo)) ?? svgs.find(dark);
  if (!onLight) {
    return null;
  }
  return { onDark: svgs.find(dark) ?? onLight, onLight };
};

/** The page's file name in components/, for a kit with logos. */
export const logoFile = (kit) => `${kit.slug}-logo.mdx`;

const LIGHT_GROUND = "#f9f8f2";
const DARK_GROUND = "#1d1c1a";

/** The logo page, marked as generated with `mark`. */
export const logoPage = (kit, { mark, mdxText, yamlString }) => {
  const logos = kitLogos(kit);
  if (!logos) {
    return null;
  }
  const { name } = kit;
  const code = `import type { ImgHTMLAttributes } from "react";

/** The ${name} logo, one for each ground, from the brand kit. */
const LOGOS = {
  "on-dark": ${JSON.stringify(logos.onDark.url)},
  "on-light": ${JSON.stringify(logos.onLight.url)},
} as const;

export interface LogoProps
  extends Omit<ImgHTMLAttributes<HTMLImageElement>, "alt" | "src"> {
  /** Height in CSS pixels; the width follows the artwork. */
  height?: number;
  /** Accessible name. */
  title?: string;
  /** The ground it sits on. */
  tone?: keyof typeof LOGOS;
}

export function Logo({
  height = 32,
  title = ${JSON.stringify(name)},
  tone = "on-light",
  style,
  ...rest
}: LogoProps) {
  return (
    <img
      {...rest}
      alt={title}
      height={height}
      src={LOGOS[tone]}
      style={{ height, width: "auto", ...style }}
    />
  );
}`;
  const tile = (ground, url) =>
    `  <div style={{ background: "${ground}", borderRadius: "8px", padding: "32px", display: "grid", placeItems: "center" }}>\n    <img alt=${yamlString(name)} src=${JSON.stringify(url)} style={{ height: "48px", width: "auto" }} />\n  </div>`;
  return `---
title: ${yamlString(`${name} logo`)}
description: ${yamlString(`The ${name} logo from its brand kit, as a React component to copy.`)}
---

${mark}

The ${mdxText(name)} logo as it is in the brand kit now. A logo changed in the kit changes here, and in the component below, on the next update.

<div style={{ display: "grid", gap: "16px", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
${tile(LIGHT_GROUND, logos.onLight.url)}
${tile(DARK_GROUND, logos.onDark.url)}
</div>

## Usage

\`\`\`tsx
import { Logo } from "./Logo";

<Logo />                    // for a light ground
<Logo tone="on-dark" />     // for a dark ground
<Logo height={64} />
\`\`\`

## Code

\`\`\`tsx Logo.tsx
${code}
\`\`\`
`;
};
