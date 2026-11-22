#!/usr/bin/env node
/**
 * Cleans logo SVGs exported from Affinity, which can't write a title:
 *
 *   pnpm logos
 *
 * For every SVG in public/brand: drops the XML declaration, the DOCTYPE and
 * Affinity's own namespace and attributes; gives it its real size from the
 * viewBox in place of 100%; names it for screen readers (role="img" and a
 * <title> that matches the page's alt text); then formats it to the repo's
 * rules. It also writes each logo's size to src/shell/brandLogoSizes.ts, so
 * the <img> tags hold the right shape before the file loads.
 *
 * Safe to run again: a cleaned file comes out the same.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const TITLE = "Pretex[t]";
const app = resolve(import.meta.dirname, "..");
const repo = resolve(app, "../..");
const brand = join(app, "public/brand");
const files = readdirSync(brand).filter((name) => name.endsWith(".svg"));

const VIEW_BOX =
  /viewBox="\s*[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/;
const OPEN_TAG = /<svg\b[^>]*>/;

const clean = (source) => {
  let svg = source
    .replace(/<\?xml[^>]*\?>\s*/g, "")
    .replace(/<!DOCTYPE[^>]*>\s*/g, "")
    .replace(/\s+xmlns:affinity="[^"]*"/g, "")
    .replace(/\s+affinity:[\w-]+="[^"]*"/g, "")
    .replace(/<title[^>]*>[\s\S]*?<\/title>\s*/g, "")
    .trimStart();
  const box = VIEW_BOX.exec(svg);
  if (!box) {
    throw new Error("A logo has no viewBox to take its size from");
  }
  const [, width, height] = box;
  svg = svg.replace(OPEN_TAG, (tag) =>
    tag
      .replace(
        /\s+(?:width|height|role|aria-labelledby|xmlns|xmlns:xlink)="[^"]*"/g,
        ""
      )
      .replace(
        "<svg",
        // xmlns is required: without it a browser won't draw the file as an
        // image, and some exports leave it out.
        `<svg xmlns="http://www.w3.org/2000/svg"${svg.includes("xlink:") ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : ""} width="${width}" height="${height}" role="img" aria-labelledby="title"`
      )
  );
  svg = svg.replace(
    OPEN_TAG,
    (tag) => `${tag}\n<title id="title">${TITLE}</title>`
  );
  return { height: Number(height), svg, width: Number(width) };
};

const sizes = {};
for (const name of files) {
  const path = join(brand, name);
  const { height, svg, width } = clean(readFileSync(path, "utf8"));
  writeFileSync(path, svg.endsWith("\n") ? svg : `${svg}\n`);
  sizes[name.replace(/\.svg$/, "")] = { height, width };
}

// Format with the same config the pre-commit hook checks against: the
// repository's root biome.jsonc, from a tree that holds only these files.
const tree = mkdtempSync(join(tmpdir(), "logos-"));
try {
  for (const file of ["biome.jsonc", ".gitignore"]) {
    copyFileSync(join(repo, file), join(tree, file));
  }
  symlinkSync(join(repo, "node_modules"), join(tree, "node_modules"));
  const paths = files.map((name) => `apps/pretext/public/brand/${name}`);
  for (const path of paths) {
    execFileSync("mkdir", ["-p", dirname(join(tree, path))]);
    copyFileSync(join(repo, path), join(tree, path));
  }
  execFileSync(
    join(repo, "node_modules/.bin/biome"),
    ["check", "--write", ...paths],
    { cwd: tree, stdio: "inherit" }
  );
  for (const path of paths) {
    copyFileSync(join(tree, path), join(repo, path));
  }
} finally {
  rmSync(tree, { force: true, recursive: true });
}

// Written in the shape the formatter wants, so the pre-commit check passes.
const entries = Object.entries(sizes)
  .map(
    ([name, { height, width }]) =>
      `  "${name}": {\n    height: ${height},\n    width: ${width},\n  },`
  )
  .join("\n");
writeFileSync(
  join(app, "src/shell/brandLogoSizes.ts"),
  `/** Each logo's own size, from its viewBox. Written by scripts/clean-logos.mjs. */
export const BRAND_LOGO_SIZES = {\n${entries}\n} as const;\n`
);
for (const [name, { width, height }] of Object.entries(sizes)) {
  console.log(`${name}.svg  ${width}×${height}  titled "${TITLE}"`);
}
