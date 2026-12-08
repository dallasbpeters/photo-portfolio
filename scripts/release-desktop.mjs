#!/usr/bin/env node
/**
 * Publishes the desktop app as a GitHub release, which the installed apps
 * then pick up through update.electronjs.org (electron/updates.mjs).
 *
 *   pnpm electron:release            the version in package.json
 *   pnpm electron:release -- patch   bump 1.2.3 → 1.2.4 first (or minor, major)
 *
 * Builds and signs the app (electron-builder, publishing nothing itself),
 * then makes release v<version> on Dallas-Peters-Design-Co/photo-portfolio
 * with the zip (what the updater downloads) and the dmg (a first install).
 * Each release needs a new, higher version: a version already released is
 * refused, since the installed apps compare versions to find updates.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const REPO = "Dallas-Peters-Design-Co/photo-portfolio";
const PKG = new URL("../package.json", import.meta.url);
const BUMPS = ["patch", "minor", "major"];

const run = (cmd, args) =>
  execFileSync(cmd, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });

const bump = (version, which) => {
  const [major, minor, patch] = version.split(".").map(Number);
  if (which === "major") {
    return `${major + 1}.0.0`;
  }
  if (which === "minor") {
    return `${major}.${minor + 1}.0`;
  }
  return `${major}.${minor}.${patch + 1}`;
};

const part = process.argv.slice(2).find((a) => BUMPS.includes(a));
const pkg = JSON.parse(readFileSync(PKG, "utf8"));
if (part) {
  const raw = readFileSync(PKG, "utf8");
  const next = bump(pkg.version, part);
  writeFileSync(
    PKG,
    raw.replace(`"version": "${pkg.version}"`, `"version": "${next}"`)
  );
  pkg.version = next;
  console.log(`Version ${next}.`);
}
const tag = `v${pkg.version}`;

const released = (() => {
  try {
    run("gh", ["release", "view", tag, "--repo", REPO]);
    return true;
  } catch {
    return false;
  }
})();
if (released) {
  console.error(
    `${tag} is already released. Run again with patch, minor or major to make a new version.`
  );
  process.exit(1);
}

console.log(`Building Photos ${pkg.version}…`);
execFileSync(
  "pnpm",
  ["exec", "electron-builder", "--mac", "--publish", "never"],
  {
    stdio: "inherit",
  }
);

const files = [
  `release/Photos-${pkg.version}-arm64-mac.zip`,
  `release/Photos-${pkg.version}-arm64.dmg`,
];
for (const file of files) {
  if (!existsSync(file)) {
    console.error(`The build made no ${file}.`);
    process.exit(1);
  }
}

console.log(`Publishing ${tag}…`);
run("gh", [
  "release",
  "create",
  tag,
  ...files,
  "--repo",
  REPO,
  "--title",
  `Photos ${pkg.version}`,
  "--notes",
  `Photos ${pkg.version} for Mac (Apple silicon). Installed apps update themselves within the hour; for a first install, open the dmg.`,
]);
console.log(`Released ${tag}: https://github.com/${REPO}/releases/tag/${tag}`);
