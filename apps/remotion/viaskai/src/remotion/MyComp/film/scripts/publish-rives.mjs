// Puts the Pretext feature animations (.riv) online and writes each link into Airtable.
//
//   node scripts/publish-rives.mjs                 shows what it would do, asks once, then does it
//   node scripts/publish-rives.mjs --yes           does it without asking
//   node scripts/publish-rives.mjs --dry           only shows what it would do
//   node scripts/publish-rives.mjs --from <folder> takes the .riv files from another folder
//   node scripts/publish-rives.mjs --setup         pick the Airtable base, table and fields from lists, and keep them
//
// Double-click scripts/publish-rives.command to run it with the Airtable token from Doppler.
//
// 1. Reads every .riv in the Google Drive folder (RIVE_DIR, or the default below) whose name is one of
//    the animations below, for example viaskai-study-files.riv. "viaskai-study-files (1).riv" and "three-pages-of-comments.riv" count too.
// 2. Uploads each to the R2 bucket "interactive" under rive/viaskai/, with a short fingerprint of the file in
//    its name. The same file always gets the same address, and a changed file gets a new one, so an old
//    address keeps working and nothing on R2 is ever replaced. Framer's Rive player needs such a direct
//    .riv address: a Google Drive link does not work there.
// 3. Finds the Airtable row for each animation's screen (SCREENS below: the row whose AIRTABLE_NAME_FIELD,
//    for example Screen, is "projects") and writes the address into AIRTABLE_LINK_FIELD. It never makes or
//    deletes a row.
// 4. Rewrites the scenes on the Mintlify page docs/components-site/rive-animations.mdx (scripts/rive-docs.mjs).
//    The page goes live once it is committed and pushed.
//
// Needs: wrangler signed in to Cloudflare (npx wrangler login), and these in the environment:
//   AIRTABLE_TOKEN       a token with data.records:read and data.records:write on the base (it is in Doppler)
//   AIRTABLE_BASE        the base id, app...
//   AIRTABLE_TABLE       the table id or name
//   AIRTABLE_NAME_FIELD  the field that holds the animation name (default "Animation")
//   AIRTABLE_LINK_FIELD  the field for the address (default "Rive URL")
// For example: doppler run -- node scripts/publish-rives.mjs
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { writeDocs } from "./rive-docs.mjs";

const BUCKET = "interactive";
const PUBLIC = "https://pub-e86e6a74971149c393c7da92e603392d.r2.dev";
const FOLDER = "rive/viaskai";
const DRIVE = path.join(
  os.homedir(),
  "Library/CloudStorage/GoogleDrive-dallaspeters@gmail.com/My Drive/Brand Kits/viaskai/Interactive"
);
const MANIFEST = path.join(import.meta.dirname, "..", "out", "published-rives.json");
const NPX = process.platform === "win32" ? "npx.cmd" : "npx";
const AIRTABLE = "https://api.airtable.com/v0";
/** Your picks from --setup: base, table and the two fields. Never the token. */
const SETTINGS = path.join(os.homedir(), ".config", "viaskai-rives.json");
const RECORD_ID = /^rec[A-Za-z0-9]{14}$/;

/** The twelve animations, one for each Pretext feature (START-HERE.md in the kit). */
const ANIMATIONS = [
  // ["viaskai-results-and-findings", "Results & Findings"],
  // ["viaskai-study-files", "Study Files"],
  // ["viaskai-literature-search", "Literature Search"],
  // ["viaskai-full-text", "Full Text"],
  ["viaskai-stories", "Stories"],
  // ["viaskai-ai-drafting", "AI Drafting"],
  // ["viaskai-proposals", "Proposals"],
  // ["viaskai-team-collaboration", "Team Collaboration"],
  // ["viaskai-roles-and-approvals", "Roles & Approvals"],
  // ["viaskai-projects", "Projects"],
  // ["viaskai-three-pages-of-comments", "Peer Reviews"],
  // ["viaskai-nothing-goes-out-unapproved", "Export"],
  // ["viaskai-intro", "Transform Study Data"],
  // // not the animation of one feature, but online too
  // ["viaskai-approve-the-findings", "Approve the findings"],
  // ["viaskai-show-them-the-table", "Show them the table"],
];

/**
 * The Airtable rows are screens, not animations: each row's Screen field (for example "projects")
 * says which screen it is. This says which screen each animation belongs to. An animation that is
 * not here goes online, but no link is written for it.
 */
// const SCREENS = {
//   "viaskai-ai-drafting": "drafting",
//   "viaskai-full-text": "papers",
//   "viaskai-literature-search": "search",
//   "viaskai-nothing-goes-out-unapproved": "export",
//   "viaskai-projects": "projects",
//   "viaskai-stories": "projects",
//   "viaskai-proposals": "proposal",
//   "viaskai-results-and-findings": "finding",
//   "viaskai-show-them-the-table": "table",
//   "viaskai-study-files": "upload",
//   "viaskai-team-collaboration": "team",
// };
const SCREENS = {
  "viaskai-stories": "drafting",
  // "viaskai-stories": "papers",
  // "viaskai-literature-search": "search",
  // "viaskai-nothing-goes-out-unapproved": "export",
  // "viaskai-projects": "projects",
  // "viaskai-stories": "projects",
  // "viaskai-proposals": "proposal",
  // "viaskai-results-and-findings": "finding",
  // "viaskai-show-them-the-table": "table",
  // "viaskai-study-files": "upload",
  // "viaskai-team-collaboration": "team",
};

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
class Stop extends Error {}
const stop = (message) => {
  throw new Stop(message);
};
const say = (message = "") => console.log(message);

/** "viaskai-study-files (1).riv" and " viaskai-study-files.riv" both mean viaskai-study-files. */
const nameOf = (file) =>
  path
    .basename(file, ".riv")
    .replace(/\s*\(\d+\)$/, "")
    .trim()
    .replace(/^(?!viaskai-)/, "viaskai-");

function pickFiles(dir) {
  if (!fs.existsSync(dir)) {
    stop(
      `There is no folder ${dir}.\nMake it in Google Drive and put the .riv files in it, or say where they are: --from <folder> (or RIVE_DIR=<folder>).`
    );
  }
  const known = new Map(ANIMATIONS);
  const byName = new Map();
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".riv")) {
      continue;
    }
    const name = nameOf(f);
    if (!known.has(name)) {
      say(`Skipped, not one of the names: ${f}`);
      continue;
    }
    const full = path.join(dir, f);
    const was = byName.get(name);
    // two copies of one animation: the newest wins
    if (!was || fs.statSync(full).mtimeMs > fs.statSync(was).mtimeMs) {
      byName.set(name, full);
    }
  }
  if (!byName.size) {
    stop(`No .riv file with one of the names is in ${dir}.`);
  }
  return [...byName].map(([name, file]) => {
    const bytes = fs.readFileSync(file);
    if (bytes.subarray(0, 4).toString("latin1") !== "RIVE") {
      stop(`${path.basename(file)} is not a Rive file (it does not start with RIVE). Export it again from Rive.`);
    }
    const print = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
    const key = `${FOLDER}/${name}-${print}.riv`;
    return { feature: known.get(name), file, key, name, size: bytes.length, url: `${PUBLIC}/${key}` };
  });
}

async function onR2(key) {
  const r = await fetch(`${PUBLIC}/${key}`, { method: "HEAD" });
  if (r.ok) {
    return true;
  }
  if (r.status === 404) {
    return false;
  }
  stop(`Could not check whether ${key} is on R2 (the address answered ${r.status}). Nothing was changed.`);
}

function uploadToR2(job) {
  const r = spawnSync(
    NPX,
    [
      "wrangler",
      "r2",
      "object",
      "put",
      `${BUCKET}/${job.key}`,
      `--file=${job.file}`,
      "--content-type=application/octet-stream",
      "--cache-control=public, max-age=31536000, immutable",
      "--remote",
    ],
    { stdio: "inherit" }
  );
  if (r.status !== 0) {
    stop(`wrangler could not upload ${job.name}. If it asks you to sign in, run: npx wrangler login`);
  }
}

function savedSettings() {
  try {
    return JSON.parse(fs.readFileSync(SETTINGS, "utf8"));
  } catch {
    return {};
  }
}

function airtableSettings() {
  const kept = savedSettings();
  const s = {
    base: process.env.AIRTABLE_BASE?.trim() || kept.base,
    link: process.env.AIRTABLE_LINK_FIELD?.trim() || kept.link || "Rive URL",
    name: process.env.AIRTABLE_NAME_FIELD?.trim() || kept.name || "Animation",
    table: process.env.AIRTABLE_TABLE?.trim() || kept.table,
    token: process.env.AIRTABLE_TOKEN?.trim(),
  };
  const missing = ["token", "base", "table"].filter((k) => !s[k]).map((k) => `AIRTABLE_${k.toUpperCase()}`);
  if (missing.length) {
    stop(
      missing.includes("AIRTABLE_TOKEN")
        ? "There is no Airtable token. Run this from publish-rives.command, which takes it from Doppler. Nothing was changed."
        : "Airtable is not set up yet: run with --setup first. Nothing was changed."
    );
  }
  return s;
}

async function airtable(s, method, suffix, body) {
  const r = await fetch(`${AIRTABLE}/${s.base}/${encodeURIComponent(s.table)}${suffix}`, {
    body: body ? JSON.stringify(body) : undefined,
    headers: { Authorization: `Bearer ${s.token}`, "Content-Type": "application/json" },
    method,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    stop(`Airtable said ${r.status}: ${data.error?.message ?? data.error?.type ?? "no reason given"}`);
  }
  return data;
}

/** The row for one animation: the row whose name field holds the animation's screen (SCREENS). */
async function findRow(s, name) {
  const screen = SCREENS[name];
  if (!screen) {
    return undefined;
  }
  const formula = `LOWER(TRIM({${s.name}}))='${screen.replace(/'/g, "\\'")}'`;
  const data = await airtable(s, "GET", `?maxRecords=2&filterByFormula=${encodeURIComponent(formula)}`);
  if (data.records.length > 1) {
    stop(`Two Airtable rows have ${s.name} = ${screen}. Make it one, then run this again.`);
  }
  return data.records[0];
}

async function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`${question} (y/n) `);
  rl.close();
  return /^y/i.test(answer.trim());
}

async function meta(token, suffix) {
  const r = await fetch(`${AIRTABLE}/meta/${suffix}`, { headers: { Authorization: `Bearer ${token}` } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    stop(`Airtable said ${r.status}: ${data.error?.message ?? data.error?.type ?? "no reason given"}`);
  }
  return data;
}

async function choose(rl, what, items, label) {
  if (!items.length) {
    stop(`Airtable shows no ${what} to this token.`);
  }
  say(`\nWhich ${what}?`);
  items.forEach((item, i) => say(`  ${String(i + 1).padStart(2)}. ${label(item)}`));
  for (;;) {
    const n = Number((await rl.question("Number: ")).trim());
    if (n >= 1 && n <= items.length) {
      return items[n - 1];
    }
    say(`Type a number from 1 to ${items.length}.`);
  }
}

/** Lists the bases, tables and fields the token can see; you pick by number, and the picks are kept. */
async function setup() {
  const token = process.env.AIRTABLE_TOKEN?.trim();
  if (!token) {
    stop("There is no Airtable token. Run this from publish-rives.command, which takes it from Doppler.");
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const { bases } = await meta(token, "bases");
    const base = await choose(rl, "base", bases, (b) => b.name);
    const { tables } = await meta(token, `bases/${base.id}/tables`);
    const table = await choose(rl, "table", tables, (t) => t.name);
    const name = await choose(rl, "field holds the animation name (for example viaskai-study-files)", table.fields, (f) => `${f.name}  (${f.type})`);
    const links = table.fields.filter((f) => ["url", "singleLineText", "multilineText", "richText"].includes(f.type));
    const link = await choose(rl, "field gets the link (a URL or text field)", links, (f) => `${f.name}  (${f.type})`);
    const kept = { base: base.id, link: link.name, name: name.name, table: table.id };
    fs.mkdirSync(path.dirname(SETTINGS), { recursive: true });
    fs.writeFileSync(SETTINGS, `${JSON.stringify(kept, null, 2)}\n`);
    say(`\nKept in ${SETTINGS}: ${base.name} > ${table.name}, name in "${name.name}", link in "${link.name}".`);
  } finally {
    rl.close();
  }
}

/** The list of published animations, kept in out/published-rives.json. */
function readBook() {
  return fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : {};
}

function addToBook(book, jobs) {
  for (const j of jobs) {
    book[j.name] = { feature: j.feature, url: j.url, when: new Date().toISOString() };
  }
  return book;
}

async function main() {
  if (flag("setup") || !(savedSettings().base || process.env.AIRTABLE_BASE)) {
    await setup();
  }
  const dir = value("from") ?? process.env.RIVE_DIR ?? DRIVE;
  const jobs = pickFiles(dir);
  const s = airtableSettings();
  for (const j of jobs) {
    j.uploaded = await onR2(j.key);
    j.row = await findRow(s, j.name);
    j.same = j.row?.fields?.[s.link] === j.url;
  }

  say(`\nFrom ${dir}:`);
  for (const j of jobs) {
    const r2 = j.uploaded ? "already on R2" : `upload ${(j.size / 1e6).toFixed(1)} MB`;
    let row = SCREENS[j.name] ? `no Airtable row with ${s.name} = ${SCREENS[j.name]}: link not written` : "no screen set for it in SCREENS: link not written";
    if (j.row) {
      row = j.same ? "Airtable already has this link" : `write into Airtable row ${j.row.id}`;
    }
    say(`  ${j.name.padEnd(36)} ${r2}, ${row}`);
    say(`  ${"".padEnd(36)} ${j.url}`);
  }
  const work = jobs.filter((j) => !j.uploaded || (j.row && !j.same));
  if (!work.length) {
    say("\nEverything is already done on R2 and in Airtable.");
    say(writeDocs(readBook(), { dry: flag("dry"), order: ANIMATIONS.map(([n]) => n) }));
    return;
  }
  say(`\nThe uploads go to the R2 bucket "${BUCKET}", where anyone with the address can open them.`);
  if (flag("dry")) {
    say(writeDocs(addToBook(readBook(), jobs), { dry: true, order: ANIMATIONS.map(([n]) => n) }));
    say("Nothing was changed (--dry).");
    return;
  }
  if (!(flag("yes") || (await ask("Go ahead?")))) {
    say("Nothing was changed.");
    return;
  }

  for (const j of jobs.filter((x) => !x.uploaded)) {
    uploadToR2(j);
    if (!(await onR2(j.key))) {
      stop(`${j.key} was sent, but its address does not answer yet. Nothing was written to Airtable for it.`);
    }
  }
  const writes = jobs.filter((j) => j.row && !j.same && RECORD_ID.test(j.row.id));
  for (let i = 0; i < writes.length; i += 10) {
    await airtable(s, "PATCH", "", {
      records: writes.slice(i, i + 10).map((j) => ({ fields: { [s.link]: j.url }, id: j.row.id })),
    });
  }

  const book = addToBook(readBook(), jobs);
  fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
  fs.writeFileSync(MANIFEST, `${JSON.stringify(book, null, 2)}\n`);
  say(`\nDone. ${jobs.filter((j) => !j.uploaded).length} uploaded, ${writes.length} Airtable links written.`);
  say(`The list of addresses is in ${path.relative(process.cwd(), MANIFEST)}.`);
  say(writeDocs(book, { order: ANIMATIONS.map(([n]) => n) }));
  const none = jobs.filter((j) => !j.row);
  if (none.length) {
    say(`No Airtable row for: ${none.map((j) => j.name).join(", ")}. Add the rows, then run this again.`);
  }
}

try {
  await main();
} catch (e) {
  if (e instanceof Stop) {
    say(`\n${e.message}`);
    process.exit(1);
  }
  throw e;
}
