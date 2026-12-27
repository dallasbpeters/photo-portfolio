/**
 * The pieces of the nightly Framer docs sync that don't touch the network or
 * the disk, so they can be tested: which code files are documented, what a new
 * file's page looks like, and how a page takes newer code.
 *
 * A page shows its component as plain React, converted by
 * scripts/framer-react; docs-framer-react.mjs writes that part, and the
 * words, pictures and links written by hand stay as they are.
 */

import {
  hasReact,
  joinReact,
  pageFiles,
  reactSection,
  withoutCode,
  withReact,
} from "./docs-framer-react.mjs";

/** Marketplace files that forbid making them your own aren't ours to publish. */
const NOT_OURS = /@framerDisableUnlink/;
const EXTENSION = /\.[jt]sx?$/;
const SEPARATORS = /[_\s]+/g;
const LOWER_UPPER = /([a-z0-9])([A-Z])/g;
const ACRONYM_WORD = /([A-Z]+)([A-Z][a-z])/g;
const DO_NOT_EDIT = /do not edit/i;
const FRAMER_GROUP =
  /("group":\s*"Framer components",\s*"pages":\s*\[)([^\]]*?)(\n?)(\s*)\]/;
const LIST_INDENT = /\n(\s*)"/;

/** The file's name without its folder, as the pages show it. */
export const baseName = (filePath) => filePath.split("/").at(-1);

/** `PretextFolderAnimation.tsx` → `pretext-folder-animation`. */
export const slugFor = (filePath) =>
  baseName(filePath)
    .replace(EXTENSION, "")
    .replace(SEPARATORS, "-")
    .replace(LOWER_UPPER, "$1-$2")
    .replace(ACRONYM_WORD, "$1-$2")
    .toLowerCase();

/** `PretextFolderAnimation.tsx` → `Pretext Folder Animation`. */
export const titleFor = (filePath) =>
  slugFor(filePath)
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

/**
 * Whether a file is one the docs leave out: a path that docs-framer.json's `ignore`
 * names, or a generated file. Brand kit files and files built from the
 * Pretext app say "Do not edit" near the top, and are documented elsewhere.
 */
export const isIgnored = (filePath, ignore, content = "") =>
  ignore.some((pattern) => new RegExp(pattern).test(filePath)) ||
  NOT_OURS.test(content) ||
  DO_NOT_EDIT.test(content.split("\n").slice(0, 15).join("\n"));

const exportLine = (exports, filePath) => {
  // A default export is named after its file in Framer's panel.
  const label = (e) =>
    `\`${e.name === "default" ? baseName(filePath).replace(EXTENSION, "") : e.name}\``;
  const components = exports.filter((e) => e.type === "component").map(label);
  const overrides = exports.filter((e) => e.type === "override").map(label);
  return [
    components.length > 0
      ? ` · **Component${components.length > 1 ? "s" : ""}:** ${components.join(", ")}`
      : "",
    overrides.length > 0
      ? ` · **Override${overrides.length > 1 ? "s" : ""}:** ${overrides.join(", ")}`
      : "",
  ].join("");
};

/** What a file holds, in a few words, from its exports. */
const kindOf = (exports) => {
  const component = exports.some((e) => e.type === "component");
  const override = exports.some((e) => e.type === "override");
  if (component && override) {
    return "A code component and overrides";
  }
  if (override) {
    return "A code override";
  }
  return "A code component";
};

/** One export of a Framer file. @typedef {{ name: string, type: string }} CodeExport */

/**
 * A file of the Framer project, as the sync reads it.
 * @typedef {{ path: string, content: string, exports?: CodeExport[] }} CodeFile
 */

/**
 * The page for a file that has none yet, with its React version.
 * @param {CodeFile} file
 * @param {import("./docs-framer-react.mjs").ReactVersion} made
 */
export const newPage = ({ path: filePath, exports = [] }, made) => {
  const name = baseName(filePath);
  const title = titleFor(filePath);
  const kind = kindOf(exports);
  return [
    "---",
    `title: ${JSON.stringify(title)}`,
    `description: ${JSON.stringify(`${kind} in the viaskai Framer project.`)}`,
    `keywords: ${JSON.stringify(["framer", ...slugFor(filePath).split("-")])}`,
    "---",
    "",
    `**File:** \`${name}\`${exportLine(exports, filePath)}`,
    "",
    "<Note>The nightly sync added this page when the file showed up in the viaskai Framer project, so it has the component but no picture or write-up yet.</Note>",
    "",
    reactSection(made),
    "",
  ].join("\n");
};

/**
 * A documented file that was moved into a folder in Framer keeps its page.
 * When a documented path is gone and exactly one new, undocumented file has
 * the same name (and no other gone path shares that name), the page follows
 * the file to its new path instead of a second page being made for it.
 * Returns the manifest with the new paths and the moves it made.
 */
export const followMoves = ({ codeFiles, manifest }) => {
  const present = new Set(codeFiles.map((file) => file.path));
  const documented = new Set(Object.values(manifest.pages).flat());
  const gone = [...documented].filter((p) => !present.has(p));
  const fresh = codeFiles
    .map((file) => file.path)
    .filter((p) => !documented.has(p));
  const count = (list, name) => list.filter((p) => baseName(p) === name).length;
  /** @type {Record<string, string>} */
  const to = {};
  for (const from of gone) {
    const name = baseName(from);
    const matches = fresh.filter((p) => baseName(p) === name);
    if (matches.length === 1 && count(gone, name) === 1) {
      to[from] = matches[0];
    }
  }
  const moved = [];
  const movedPages = {};
  for (const [slug, paths] of Object.entries(manifest.pages)) {
    movedPages[slug] = paths.map((p) => {
      if (!to[p]) {
        return p;
      }
      moved.push({ from: p, slug, to: to[p] });
      return to[p];
    });
  }
  return { manifest: { ...manifest, pages: movedPages }, moved };
};

/**
 * Files that are gone from Framer but still have a page with their Framer
 * code on it, taken from that page, so they can become plain React too.
 */
export const orphanFiles = ({ codeFiles, manifest: given, pages }) => {
  const { manifest } = followMoves({ codeFiles, manifest: given });
  const present = new Set(codeFiles.map((file) => file.path));
  return Object.entries(manifest.pages)
    .filter(([slug]) => pages[slug] && !hasReact(pages[slug]))
    .flatMap(([slug, paths]) =>
      paths
        .filter((filePath) => !present.has(filePath))
        .flatMap((filePath) => {
          const kept = pageFiles(pages[slug])?.find(
            ({ name }) => name === baseName(filePath)
          );
          return kept ? [{ content: kept.src, path: filePath }] : [];
        })
    );
};

/**
 * Works out what the sync writes. `codeFiles` are the project's files
 * (`{ path, content, exports }`), `manifest` is docs-framer.json, `pages`
 * maps a page's slug to its text, and `react` maps a file's path to its
 * React version. Returns the pages to rewrite, the new pages, the manifest
 * with them added, the documented files that moved, the ones that are gone,
 * and the ones with no React version: their pages stay as they were, and a
 * new file gets no page until it has one. The manifest's `codeHold` names the
 * pages that keep their settings but show no code, because the component
 * started as someone else's.
 */
export const planSync = ({ codeFiles, manifest: given, pages, react }) => {
  const { manifest, moved } = followMoves({ codeFiles, manifest: given });
  const present = new Set(codeFiles.map((file) => file.path));
  const documented = new Set(Object.values(manifest.pages).flat());
  /** @type {Record<string, string>} */
  const updated = {};
  /** @type {string[]} */
  const missing = [];
  /** @type {string[]} */
  const unconverted = [];

  for (const [slug, paths] of Object.entries(manifest.pages)) {
    const page = pages[slug];
    if (page === undefined) {
      continue;
    }
    missing.push(...paths.filter((p) => !present.has(p)));
    if (manifest.codeHold?.[slug] !== undefined) {
      const next = withoutCode(page);
      if (next !== page) {
        updated[slug] = next;
      }
      continue;
    }
    const failed = paths.filter((p) => !react.has(p));
    if (failed.length > 0) {
      unconverted.push(...failed.filter((p) => present.has(p)));
      continue;
    }
    const next = withReact(page, joinReact(paths.map((p) => react.get(p))));
    if (next !== page) {
      updated[slug] = next;
    }
  }

  const taken = new Set(Object.keys(manifest.pages));
  const created = [];
  const added = {};
  for (const file of [...codeFiles].sort((a, b) =>
    a.path.localeCompare(b.path)
  )) {
    if (
      documented.has(file.path) ||
      isIgnored(file.path, manifest.ignore, file.content)
    ) {
      continue;
    }
    const made = react.get(file.path);
    if (!made) {
      unconverted.push(file.path);
      continue;
    }
    let slug = slugFor(file.path);
    for (let n = 2; taken.has(slug) || slug === "overview"; n += 1) {
      slug = `${slugFor(file.path)}-${n}`;
    }
    taken.add(slug);
    added[slug] = [file.path];
    created.push({ content: newPage(file, made), path: file.path, slug });
  }

  return {
    created,
    manifest: { ...manifest, pages: { ...manifest.pages, ...added } },
    missing,
    moved,
    unconverted,
    updated,
  };
};

/** `["a", "b"]` as the formatter writes it, with a space after each comma. */
const quoted = (paths) => paths.map((p) => JSON.stringify(p)).join(", ");

/** `{ "a": "b" }` as the formatter writes an object nested one level in. */
const nested = (object) => {
  const entries = Object.entries(object);
  if (entries.length === 0) {
    return "{}";
  }
  const lines = entries
    .map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`)
    .join(",\n");
  return `{\n${lines}\n  }`;
};

/**
 * docs-framer.json's text, with every list it keeps: one left out here would
 * be lost the next time a component is added, and held code published.
 */
export const manifestText = (manifest) => {
  const pages = Object.entries(manifest.pages)
    .map(([slug, paths]) => `    ${JSON.stringify(slug)}: [${quoted(paths)}]`)
    .join(",\n");
  const ignore = manifest.ignore
    .map((pattern) => `    ${JSON.stringify(pattern)}`)
    .join(",\n");
  const lists = ["codeHold", "canvas", "canvasHold", "canvasSkip"]
    .filter((name) => manifest[name] !== undefined)
    .map((name) => `  ${JSON.stringify(name)}: ${nested(manifest[name])}`)
    .join(",\n");
  return `{\n  "project": ${JSON.stringify(manifest.project)},\n  "ignore": [\n${ignore}\n  ],\n  "pages": {\n${pages}\n  },\n${lists}\n}\n`;
};

/** The overview with a row for each new page, in its own table at the end. */
export const withOverviewRows = (overview, created) => {
  if (created.length === 0) {
    return overview;
  }
  const heading = "## Added by the nightly sync";
  const rows = created.map(
    (c) =>
      `| [${c.title ?? titleFor(c.path)}](/framer/${c.slug}) | \`${c.path}\` | New in the Framer project; no write-up yet. |`
  );
  if (overview.includes(heading)) {
    return `${overview.trimEnd()}\n${rows.join("\n")}\n`;
  }
  return [
    overview.trimEnd(),
    "",
    heading,
    "",
    "These files and canvas components showed up in the Framer project after the pages above were written. Each page has the component as plain React, ready to copy.",
    "",
    "| Component | File | What it does |",
    "| --- | --- | --- |",
    ...rows,
    "",
  ].join("\n");
};

/**
 * docs.json's text with each new page added to the end of the Framer
 * components group, the rest of the file as it was; or null when the group
 * can't be found that way, so the caller rewrites the whole file instead.
 */
export const withNavPagesText = (text, slugs) => {
  const match = text.match(FRAMER_GROUP);
  if (!match) {
    return null;
  }
  const [, open, list, newline, close] = match;
  const fresh = slugs.filter((slug) => !list.includes(`"framer/${slug}"`));
  if (fresh.length === 0) {
    return text;
  }
  const indent = list.match(LIST_INDENT)?.[1] ?? `${close}  `;
  const added = fresh.map((slug) => `,\n${indent}"framer/${slug}"`).join("");
  return text.replace(
    FRAMER_GROUP,
    () => `${open}${list.trimEnd()}${added}${newline}${close}]`
  );
};

/** docs.json with each new page in the Framer components group. */
export const withNavPages = (config, slugs) => {
  const visit = (groups) => {
    for (const group of groups ?? []) {
      if (group?.group === "Framer components") {
        for (const slug of slugs) {
          const page = `framer/${slug}`;
          if (!group.pages.includes(page)) {
            group.pages.push(page);
          }
        }
        return true;
      }
    }
    return false;
  };
  const nav = config.navigation;
  if (!(visit(nav.groups) || (nav.tabs ?? []).some((t) => visit(t.groups)))) {
    nav.groups = [
      ...(nav.groups ?? []),
      {
        group: "Framer components",
        pages: slugs.map((slug) => `framer/${slug}`),
      },
    ];
  }
  return config;
};
