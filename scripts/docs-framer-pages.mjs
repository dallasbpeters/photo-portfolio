/**
 * The pieces of the nightly Framer docs sync that don't touch the network or
 * the disk, so they can be tested: which code files are documented, what a new
 * file's page looks like, and how a page takes newer code.
 *
 * A page's code lives in its `ComponentCode` widget as a `files` array of
 * `{ name, src }`; the sync rewrites only that array, so the words, pictures
 * and links written by hand stay as they are.
 */

const FILES = /^ {2}const files = (\[.*\]);$/m;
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
  DO_NOT_EDIT.test(content.split("\n").slice(0, 15).join("\n"));

/** The `files` array a page's widget holds now, or null if it has none. */
export const pageFiles = (page) => {
  const match = page.match(FILES);
  return match ? JSON.parse(match[1]) : null;
};

/** The page with its widget holding `files`, or the page as it was. */
export const withFiles = (page, files) => {
  if (!FILES.test(page)) {
    return page;
  }
  const json = JSON.stringify(files);
  return page.replace(FILES, () => `  const files = ${json};`);
};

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
 * The page for a file that has none yet: its code, ready to copy.
 * @param {CodeFile} file
 */
export const newPage = ({ path: filePath, content, exports = [] }) => {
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
    "<Note>The nightly sync added this page when the file showed up in the viaskai Framer project, so it has the code but no picture or write-up yet.</Note>",
    "",
    "## Code",
    "",
    `The whole file, \`${name}\`. **Copy** puts it on your clipboard, **Download** saves it as a file, and **View code** shows it here.`,
    "",
    "To use it in another Framer project, add a new code file there with the same name and paste the code in.",
    "",
    "<ComponentCode />",
    "",
    WIDGET.replace("__FILES__", () => JSON.stringify([{ name, src: content }])),
  ].join("\n");
};

/**
 * Works out what the sync writes. `codeFiles` are the project's files
 * (`{ path, content, exports }`), `manifest` is docs-framer.json, and `pages` maps a
 * page's slug to its text. Returns the pages to rewrite, the new pages, the
 * manifest with them added, the documented files that moved, and the ones
 * that are gone.
 */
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

export const planSync = ({ codeFiles, manifest: given, pages }) => {
  const { manifest, moved } = followMoves({ codeFiles, manifest: given });
  const byPath = new Map(codeFiles.map((file) => [file.path, file]));
  const documented = new Set(Object.values(manifest.pages).flat());
  /** @type {Record<string, string>} */
  const updated = {};
  /** @type {string[]} */
  const missing = [];

  for (const [slug, paths] of Object.entries(manifest.pages)) {
    const page = pages[slug];
    if (page === undefined) {
      continue;
    }
    const gone = paths.filter((p) => !byPath.has(p));
    if (gone.length > 0) {
      missing.push(...gone);
      continue;
    }
    const files = paths.map((p) => ({
      name: baseName(p),
      src: byPath.get(p).content,
    }));
    // Compare the code, not the text: the first pages were written with
    // non-ASCII characters escaped, and the same code can read differently.
    if (JSON.stringify(pageFiles(page)) !== JSON.stringify(files)) {
      updated[slug] = withFiles(page, files);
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
    let slug = slugFor(file.path);
    for (let n = 2; taken.has(slug) || slug === "overview"; n += 1) {
      slug = `${slugFor(file.path)}-${n}`;
    }
    taken.add(slug);
    added[slug] = [file.path];
    created.push({ content: newPage(file), path: file.path, slug });
  }

  return {
    created,
    manifest: { ...manifest, pages: { ...manifest.pages, ...added } },
    missing,
    moved,
    updated,
  };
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
    "These files and canvas components showed up in the Framer project after the pages above were written. A code page has the code, ready to copy; a canvas page lists the variants and properties.",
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

const WIDGET = String.raw`export const ComponentCode = () => {
  const files = __FILES__;
  const [index, setIndex] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const file = files[index];
  const lines = file.src.split("\n").length;
  const download = () => {
    const blob = new Blob([file.src], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const copy = () => {
    navigator.clipboard.writeText(file.src).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };
  const button = "inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer";
  return (
    <div className="not-prose my-6 rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800">
        {files.length > 1 ? (
          <div className="flex gap-1 mr-auto">
            {files.map((f, i) => (
              <button key={f.name} type="button" onClick={() => { setIndex(i); setCopied(false); }} className={"rounded-md px-2.5 py-1 text-sm font-mono " + (i === index ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800")}>{f.name}</button>
            ))}
          </div>
        ) : (
          <span className="mr-auto text-sm font-mono text-zinc-700 dark:text-zinc-300">{file.name}</span>
        )}
        <span className="text-xs text-zinc-500">{lines} lines</span>
        <button type="button" className={button} onClick={copy}>{copied ? "Copied" : "Copy"}</button>
        <button type="button" className={button} onClick={download}>Download</button>
        <button type="button" className={button} onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Hide code" : "View code"}</button>
      </div>
      {open ? (
        <pre className="m-0 max-h-[640px] overflow-auto bg-white dark:bg-zinc-950 p-4 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200"><code>{file.src}</code></pre>
      ) : null}
    </div>
  );
};`;
