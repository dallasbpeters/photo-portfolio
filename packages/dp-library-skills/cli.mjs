#!/usr/bin/env node
/**
 * Adds a skill from GitHub to the Library's Skills, as "Add from GitHub" does
 * in the Library. The site fetches the repo's SKILL.md itself; this only
 * names the source and signs in with your key for scripts (Settings →
 * Download key for scripts, saved to Downloads as publish-token.txt).
 *
 *   npx dp-library-skills add owner/repo
 *   npx dp-library-skills add owner/repo@skill-name --output tags
 *   npx dp-library-skills add https://github.com/owner/repo/blob/main/x/SKILL.md
 *   npx dp-library-skills list
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const OUTPUTS = ["actions", "tags", "alt", "title", "notes", "check"];
const HELP = `Usage:
  npx dp-library-skills add <source> [--output ${OUTPUTS.join("|")}]
  npx dp-library-skills list

<source> is owner/repo, owner/repo@skill-name, owner/repo/path, or a GitHub
link to a SKILL.md. --output is what the skill gives: actions (it does tasks
with the app's tools, the default, as in the Library) or what it gives each
picture.

Options:
  --site <url>   The site (default https://www.dallaspeters.com, or DP_LIBRARY_SITE)
  --key <file>   Your key for scripts (default ~/Downloads/publish-token.txt,
                 or the DP_LIBRARY_KEY variable)`;

const args = process.argv.slice(2);
const option = (name) => {
  const at = args.indexOf(`--${name}`);
  if (at === -1) {
    return null;
  }
  const value = args[at + 1];
  args.splice(at, 2);
  return value ?? null;
};

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const site = (
  option("site") ??
  process.env.DP_LIBRARY_SITE ??
  "https://www.dallaspeters.com"
).replace(/\/+$/, "");
const keyFile =
  option("key") ?? join(homedir(), "Downloads", "publish-token.txt");
const output = option("output") ?? "actions";
const [command, source] = args;

const readKey = () => {
  const fromEnv = process.env.DP_LIBRARY_KEY?.trim();
  if (fromEnv) {
    return fromEnv;
  }
  try {
    return readFileSync(keyFile, "utf8").trim();
  } catch {
    return fail(
      `No key for scripts at ${keyFile}.\nOn the site: Settings → Download key for scripts. Then run this again.`
    );
  }
};

const call = async (init) => {
  const res = await fetch(`${site}/api/collections${init.query ?? ""}`, {
    body: init.body ? JSON.stringify(init.body) : undefined,
    headers: {
      Authorization: `Bearer ${readKey()}`,
      "Content-Type": "application/json",
    },
    method: init.body ? "POST" : "GET",
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    fail(
      "The key for scripts has run out or is wrong. Download it again: Settings → Download key for scripts."
    );
  }
  if (!res.ok) {
    fail(data.error ?? `The site answered ${res.status}`);
  }
  return data;
};

const list = (skills) => {
  for (const skill of skills) {
    console.log(`  ${skill.name}  (${skill.output})`);
  }
};

if (command === "add" && source) {
  if (!OUTPUTS.includes(output)) {
    fail(`--output must be one of: ${OUTPUTS.join(", ")}`);
  }
  const before = await call({ query: "?skills=1" });
  const known = new Set((before.skills ?? []).map((s) => s.id));
  const after = await call({
    body: { action: "skills.import", output, source },
  });
  const added = (after.skills ?? []).filter((s) => !known.has(s.id));
  console.log(
    added.length > 0
      ? `Added to the Library: ${added.map((s) => s.name).join(", ")}`
      : "Done. The Library already had a skill by that name."
  );
} else if (command === "list") {
  const state = await call({ query: "?skills=1" });
  list(state.skills ?? []);
} else {
  console.log(HELP);
  process.exit(command ? 1 : 0);
}
