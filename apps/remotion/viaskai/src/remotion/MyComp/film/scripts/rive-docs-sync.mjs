// Puts .riv files that rivall or rivup just uploaded onto the Mintlify Rive page, and pushes it.
//
//   node scripts/rive-docs-sync.mjs viaskai-intro=/path/to/viaskai-intro.riv [more name=file ...]
//   add --no-push to only change the page
//
// rivall and rivup (~/.rivall.zsh, ~/.zshrc) upload to the root of the R2 bucket "interactive" and
// replace the file there, so each address stays the same. The page links to that address with the
// file's fingerprint after it (?v=...), so a browser loads the new file and not a kept copy.
// Only viaskai-* files go on the page. It commits docs/components-site/rive-animations.mdx alone:
// other changes in the checkout are left as they are.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { docsPage, writeDocs } from "./rive-docs.mjs";

const PUBLIC = "https://pub-e86e6a74971149c393c7da92e603392d.r2.dev";
const MANIFEST = path.join(import.meta.dirname, "..", "out", "published-rives.json");

const args = process.argv.slice(2);
const push = !args.includes("--no-push");
const uploads = args
  .filter((a) => a.includes("="))
  .map((a) => {
    const at = a.indexOf("=");
    return { file: a.slice(at + 1), name: a.slice(0, at) };
  })
  .filter(({ name, file }) => name.startsWith("viaskai-") && fs.existsSync(file));

if (!uploads.length) {
  console.log("Docs: no viaskai .riv in this upload, so the Rive page stays as it is.");
  process.exit(0);
}

const book = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : {};
for (const { name, file } of uploads) {
  const print = createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 10);
  book[name] = { ...book[name], url: `${PUBLIC}/${name}.riv?v=${print}`, when: new Date().toISOString() };
}
fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
fs.writeFileSync(MANIFEST, `${JSON.stringify(book, null, 2)}\n`);
// Keep the page's own order: each file where it first shows on the page.
const page = docsPage();
const order = page
  ? [...new Set([...fs.readFileSync(page, "utf8").matchAll(/file="(viaskai-[^"]+)"/g)].map((m) => m[1]))]
  : [];
console.log(`Docs: ${writeDocs(book, { order })}`);

if (!(push && page)) {
  process.exit(0);
}
const repo = path.dirname(path.dirname(path.dirname(page)));
const git = (...rest) => spawnSync("git", ["-C", repo, ...rest], { encoding: "utf8" });
if (git("diff", "--quiet", "--", page).status === 0) {
  process.exit(0);
}
const names = uploads.map((u) => u.name).join(", ");
if (git("commit", "-q", "-m", `Rive page: new ${names}`, "--", page).status !== 0) {
  console.log("Docs: the commit failed. The page is changed but not pushed.");
  process.exit(1);
}
const pulled = git("pull", "-q", "--rebase", "--autostash");
const pushed = pulled.status === 0 ? git("push", "-q") : pulled;
if (pushed.status !== 0) {
  console.log(`Docs: committed, but the push failed. Run git push in ${repo}.\n${pushed.stderr}`);
  process.exit(1);
}
console.log("Docs: pushed. Mintlify puts the Rive page live in about a minute.");
