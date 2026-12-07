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
 * names the source (packages/dp-library-skills).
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

const WORDS = /\s+/;
/** The runners an install command starts with. */
const RUNNERS = new Set([
  "npx",
  "pnpx",
  "bunx",
  "yarn",
  "pnpm",
  "dlx",
  "-y",
  "--yes",
]);
const SKILL_FLAGS = new Set(["--skill", "-s"]);

/**
 * The source an install command names, or the input as it is when it is
 * not one. Takes what skill directories tell you to paste, such as
 * `npx skills add owner/repo`, `npx skills add owner/repo --skill name`,
 * `pnpm dlx add-skill owner/repo` or `npx dp-library-skills add owner/repo`:
 * the runner, the package and `add` are skipped, and a --skill name becomes
 * owner/repo@name.
 */
/** The --skill (or -s) name a command gives, if any. */
const skillFlagOf = (words: string[]): string => {
  const at = words.findIndex((w) => SKILL_FLAGS.has(w));
  if (at !== -1) {
    return words[at + 1] ?? "";
  }
  return (
    words.find((w) => w.startsWith("--skill="))?.slice("--skill=".length) ?? ""
  );
};

/** The words left once options and the skill flag's value are taken out. */
const plainWords = (words: string[]): string[] =>
  words.filter(
    (w, i) =>
      !(
        RUNNERS.has(w) ||
        w.startsWith("-") ||
        SKILL_FLAGS.has(words[i - 1] ?? "")
      )
  );

export const sourceOfCommand = (input: string): string => {
  const words = input.trim().split(WORDS).filter(Boolean);
  if (!RUNNERS.has(words[0] ?? "")) {
    return input.trim();
  }
  // The first plain word is the package; the source follows it.
  const [, ...rest] = plainWords(words);
  const source = rest.find((w) => w !== "add" && w !== "install") ?? "";
  if (!source) {
    return input.trim();
  }
  const skill = skillFlagOf(words);
  if (!skill || source.includes("@")) {
    return source;
  }
  // A whole repo's link with --skill names one skill in it, as owner/repo
  // does; a link to a folder or file already says which.
  const link = GITHUB_URL.exec(source.replace(GIT_SUFFIX, ""));
  if (link) {
    const [, owner, repo, ref] = link;
    return ref ? source : `${owner}/${repo}@${skill}`;
  }
  return source.includes("://") ? source : `${source}@${skill}`;
};

/**
 * The raw addresses to try for a source, in order. Takes `owner/repo`,
 * `owner/repo/path/to/skill`, `owner/repo@skill-name` (looked for in
 * skills/ and at the top), or a github.com or raw.githubusercontent.com link.
 * Empty when it is none of those.
 */
export const skillSourceUrls = (input: string): string[] => {
  const source = sourceOfCommand(input).replace(GIT_SUFFIX, "");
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

/** A repo and the skill named in it, for looking through the repo's files. */
export interface SkillSearch {
  name: string | null;
  owner: string;
  repo: string;
}

/**
 * The repo and skill a source names, for when no file is where it usually
 * is: skills often sit deep in a repo (examples/agent/skills/name/SKILL.md),
 * and the skills tool finds them anywhere. Null for a link to one file.
 */
export const skillSearchOf = (input: string): SkillSearch | null => {
  const source = sourceOfCommand(input).replace(GIT_SUFFIX, "");
  const link = GITHUB_URL.exec(source);
  if (link) {
    const [, owner = "", repo = "", ref] = link;
    return ref ? null : { name: null, owner, repo };
  }
  const short = SHORT.exec(source);
  if (!short) {
    return null;
  }
  const [, owner = "", repo = "", name, path] = short;
  return path || !(PART.test(owner) && PART.test(repo))
    ? null
    : { name: name ?? null, owner, repo };
};

/**
 * The SKILL.md a repo's file list holds for a skill: the one in a folder of
 * that name, nearest the top; with no name, the repo's only SKILL.md.
 */
export const skillPathIn = (
  paths: string[],
  name: string | null
): string | null => {
  const skills = paths.filter((path) => path.endsWith("/SKILL.md"));
  if (!name) {
    return skills.length === 1 ? (skills[0] ?? null) : null;
  }
  const wanted = `/${name.toLowerCase()}/skill.md`;
  const found = skills
    .filter((path) => `/${path.toLowerCase()}`.endsWith(wanted))
    .sort((a, b) => a.split("/").length - b.split("/").length);
  return found[0] ?? null;
};

/** The raw address of a file found in a repo's list. */
export const rawSkillUrl = (
  search: SkillSearch,
  path: string
): string | null =>
  cleanPath(path) === path
    ? raw(search.owner, search.repo, "HEAD", path)
    : null;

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
