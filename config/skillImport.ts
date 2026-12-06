import {
  type AssetSkill,
  MAX_INSTRUCTION,
  MAX_SKILL_NAME,
  type SkillOutput,
} from "./assetSkills.js";

/**
 * A skill brought in from GitHub: a SKILL.md, as the skills that agents share
 * are written (a name and a description in front matter, the instructions
 * under it). Shared by the server, which fetches and saves it
 * (api/_lib/assetSkills.ts, "skills.import"), and the npx command, which only
 * names the source (packages/library-skills).
 *
 * Only GitHub, and only its raw file host, is ever fetched: the address is
 * built here from the parts of the source, never taken as given.
 */

const RAW = "https://raw.githubusercontent.com";
const PART = /^[\w.-]+$/;
const GITHUB_URL =
  /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)(?:\/(?:blob|tree)\/([\w.-]+)(?:\/(.*))?)?\/?$/;
const RAW_URL =
  /^https:\/\/raw\.githubusercontent\.com\/([\w.-]+)\/([\w.-]+)\/([\w.-]+)\/(.+)$/;
const SHORT = /^([\w.-]+)\/([\w.-]+)(?:@([\w.-]+))?(?:\/(.+))?$/;
const SAFE_PATH = /^[\w./-]*$/;
const SKILL_FILE = /\.md$/i;
const EDGE_SLASHES = /^\/+|\/+$/g;
const GIT_SUFFIX = /\.git$/;

/** A path inside a repo, kept to plain names: no "..", no odd characters. */
const cleanPath = (path: string | undefined): string | null => {
  const trimmed = (path ?? "").replace(EDGE_SLASHES, "");
  if (!SAFE_PATH.test(trimmed) || trimmed.split("/").includes("..")) {
    return null;
  }
  return trimmed;
};

/** The SKILL.md a folder path means, or the file itself. */
const skillFileAt = (path: string): string =>
  SKILL_FILE.test(path) ? path : `${path ? `${path}/` : ""}SKILL.md`;

const raw = (owner: string, repo: string, ref: string, path: string) =>
  `${RAW}/${owner}/${repo}/${ref}/${path}`;

/**
 * The raw addresses to try for a source, in order. Takes `owner/repo`,
 * `owner/repo/path/to/skill`, `owner/repo@skill-name` (looked for in
 * skills/ and at the top), or a github.com or raw.githubusercontent.com link.
 * Empty when it is none of those.
 */
export const skillSourceUrls = (input: string): string[] => {
  const source = input.trim().replace(GIT_SUFFIX, "");
  const rawLink = RAW_URL.exec(source);
  if (rawLink) {
    const [, owner = "", repo = "", ref = "", path] = rawLink;
    const clean = cleanPath(path);
    return clean ? [raw(owner, repo, ref, skillFileAt(clean))] : [];
  }
  const link = GITHUB_URL.exec(source);
  if (link) {
    const [, owner = "", repo = "", ref = "HEAD", path] = link;
    const clean = cleanPath(path);
    return clean === null ? [] : [raw(owner, repo, ref, skillFileAt(clean))];
  }
  const short = SHORT.exec(source);
  if (!short) {
    return [];
  }
  const [, owner = "", repo = "", name, path] = short;
  if (!(PART.test(owner) && PART.test(repo))) {
    return [];
  }
  if (name) {
    return [
      raw(owner, repo, "HEAD", `skills/${name}/SKILL.md`),
      raw(owner, repo, "HEAD", `${name}/SKILL.md`),
    ];
  }
  const clean = cleanPath(path);
  return clean === null ? [] : [raw(owner, repo, "HEAD", skillFileAt(clean))];
};

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
const FIELD = /^(name|description):\s*(.*)$/;
const QUOTES = /^(["'])(.*)\1$/;
const LINE_BREAK = /\r?\n/;
const HEADING = /^#\s+(.+)$/m;

export interface ParsedSkill {
  body: string;
  description: string;
  name: string;
}

/** A SKILL.md's name, description and instructions; null with no name. */
export const parseSkillMd = (text: string): ParsedSkill | null => {
  const front = FRONT_MATTER.exec(text);
  const fields: Partial<Record<string, string>> = {};
  for (const line of (front?.[1] ?? "").split(LINE_BREAK)) {
    const match = FIELD.exec(line.trim());
    if (match?.[1]) {
      fields[match[1]] = (match[2] ?? "").trim().replace(QUOTES, "$2");
    }
  }
  const body = (front ? text.slice(front[0].length) : text).trim();
  const heading = HEADING.exec(body)?.[1]?.trim();
  const name = fields.name || heading || "";
  if (!(name && body)) {
    return null;
  }
  return { body, description: fields.description ?? "", name };
};

/** The skill as the Library keeps it, with the result it is asked for. */
export const importedSkill = (
  parsed: ParsedSkill,
  output: SkillOutput
): Omit<AssetSkill, "id"> => ({
  instruction: [parsed.description, parsed.body]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, MAX_INSTRUCTION),
  name: parsed.name.slice(0, MAX_SKILL_NAME),
  output,
});
