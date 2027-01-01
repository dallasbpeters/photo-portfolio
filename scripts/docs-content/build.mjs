/**
 * Writes the site content pages on the components site
 * (docs/components-site/site-content) from site-content.json, and puts them in
 * the menu. After a change to the text, edit the JSON and run:
 *
 *   node scripts/docs-content/build.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { contentGroup, contentPages } from "./pages.mjs";

const SITE = path.resolve(import.meta.dirname, "../../docs/components-site");
const FOLDER = path.join(SITE, "site-content");
const CONFIG = path.join(SITE, "docs.json");

const content = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "site-content.json"), "utf8")
);

rmSync(FOLDER, { force: true, recursive: true });
for (const [name, text] of contentPages(content)) {
  const file = path.join(FOLDER, name);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

const config = JSON.parse(readFileSync(CONFIG, "utf8"));
const group = contentGroup(content);
const others = config.navigation.pages.filter(
  (entry) => entry.group !== group.group && entry.group !== "Start here"
);
config.navigation.pages = [
  { group: "Start here", pages: ["start"] },
  group,
  ...others,
];
writeFileSync(CONFIG, `${JSON.stringify(config, null, 2)}\n`);
execFileSync("node_modules/.bin/biome", ["format", "--write", CONFIG], {
  cwd: path.resolve(SITE, "../.."),
  stdio: "ignore",
});
