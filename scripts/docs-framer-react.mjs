/**
 * What a Framer page says about its component's plain React version: how to
 * use it, its props, and the files themselves. The sync writes the part
 * between the `react-sync` markers and the code widget; every other word on
 * the page is written by hand and stays.
 */

/**
 * The code widget on a Framer page: a component's files with Copy, Download,
 * Download all (one zip) and View code. It goes into the page's own MDX,
 * since Mintlify pages can't share a component that takes this much code.
 *
 * Write no comments in it. Mintlify rewrites a page when it deploys, and moves
 * a comment out to the line above the export. That makes the code plain text,
 * and the whole page shows "A parsing error occured". "Download all" makes a
 * zip with nothing compressed: each file, then the list of them.
 */
const WIDGET = String.raw`export const ComponentCode = () => {
  const files = __FILES__;
  const [index, setIndex] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const file = files[index];
  const lines = file.src.split("\n").length;
  const pick = (next) => {
    setIndex(next);
    setCopied(false);
  };
  const save = (name, parts, type) => {
    const url = URL.createObjectURL(new Blob(parts, { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const download = () => save(file.name, [file.src], "text/plain;charset=utf-8");
  const downloadAll = () => {
    const bytes = (values) => {
      const view = new DataView(new ArrayBuffer(values.reduce((sum, [size]) => sum + size, 0)));
      let at = 0;
      for (const [size, value] of values) {
        view[size === 4 ? "setUint32" : "setUint16"](at, value, true);
        at += size;
      }
      return new Uint8Array(view.buffer);
    };
    const checksum = (data) => {
      let crc = -1;
      for (const byte of data) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit += 1) {
          crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
        }
      }
      return ~crc >>> 0;
    };
    const parts = [];
    const list = [];
    let offset = 0;
    let listSize = 0;
    for (const { name, src } of files) {
      const path = new TextEncoder().encode(name);
      const data = new TextEncoder().encode(src);
      const about = [[2, 20], [2, 2048], [2, 0], [2, 0], [2, 23585], [4, checksum(data)], [4, data.length], [4, data.length], [2, path.length], [2, 0]];
      const head = bytes([[4, 0x04034b50], ...about]);
      const entry = bytes([[4, 0x02014b50], [2, 20], ...about, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]);
      parts.push(head, path, data);
      list.push(entry, path);
      offset += head.length + path.length + data.length;
      listSize += entry.length + path.length;
    }
    const end = bytes([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, listSize], [4, offset], [2, 0]]);
    save(files[0].name.replace(/\.\w+$/, ".zip"), [...parts, ...list, end], "application/zip");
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
        {files.length > 4 ? (
          <select value={index} onChange={(event) => pick(Number(event.target.value))} aria-label="File" className="mr-auto rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1.5 text-sm font-mono text-zinc-900 dark:text-zinc-100">
            {files.map((f, i) => (
              <option key={f.name} value={i}>{f.name}</option>
            ))}
          </select>
        ) : files.length > 1 ? (
          <div className="flex flex-wrap gap-1 mr-auto">
            {files.map((f, i) => (
              <button key={f.name} type="button" onClick={() => pick(i)} aria-pressed={i === index} className={"rounded-md px-2.5 py-1 text-sm font-mono cursor-pointer " + (i === index ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800")}>{f.name}</button>
            ))}
          </div>
        ) : (
          <span className="mr-auto text-sm font-mono text-zinc-700 dark:text-zinc-300">{file.name}</span>
        )}
        <span className="text-xs text-zinc-500">{lines} lines</span>
        <button type="button" className={button} onClick={copy}>{copied ? "Copied" : "Copy"}</button>
        <button type="button" className={button} onClick={download}>Download</button>
        {files.length > 1 ? (
          <button type="button" className={button} onClick={downloadAll}>{"Download all " + files.length}</button>
        ) : null}
        <button type="button" className={button} onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Hide code" : "View code"}</button>
      </div>
      {open ? (
        <pre className="m-0 max-h-[640px] overflow-auto bg-white dark:bg-zinc-950 p-4 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200"><code>{file.src}</code></pre>
      ) : null}
    </div>
  );
};`;

const START = "{/* react-sync:start */}";
const END = "{/* react-sync:end */}";
const BLOCK =
  /\{\/\* react-sync:start \*\/\}[\s\S]*?\{\/\* react-sync:end \*\/\}/;
const WIDGET_CODE = /export const ComponentCode = \(\) => \{\n[\s\S]*?\n\};/;
/** The code section as the first pages had it, before the React version. */
const OLD_WORDS =
  /(## Code\n\n(?:(?!<ComponentCode)[\s\S])*)?<ComponentCode \/>/;
const FILES = /^ {2}const files = (\[.*\]);$/m;
const PIPE = /\|/g;

/**
 * A converted component, from scripts/framer-react.
 * @typedef {{ name: string, note: string, type: string, fallback: string }} Prop
 * @typedef {{ files: { name: string, src: string }[], isDefault: boolean, name: string, notes: string[], own?: number, overrides: string[], packages: string[], props: Prop[] }} ReactVersion
 */

/** The files a page's widget holds now, or null if it has none. */
export const pageFiles = (page) => {
  const match = page.match(FILES);
  return match ? JSON.parse(match[1]) : null;
};

/** Whether a page's code is plain React already. */
export const hasReact = (page) => BLOCK.test(page);

const code = (text) => (text ? `\`${text.replace(PIPE, "\\|")}\`` : "");

const cell = (text) =>
  text.replace(PIPE, "\\|").replace(/[{}<]/g, (letter) => `\\${letter}`);

const listed = (names) => {
  const all = names.map((name) => `\`${name}\``);
  return all.length > 1
    ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`
    : all[0];
};

const propsTable = (props) => {
  const hasNotes = props.some(({ note }) => note);
  const row = (cells) =>
    `| ${(hasNotes ? cells : cells.slice(0, 3)).join(" | ")} |`;
  return [
    "### Props",
    "",
    row(["Prop", "Type", "Default", "What it does"]),
    row(["---", "---", "---", "---"]),
    ...props.map((prop) =>
      row([
        `\`${prop.name}\``,
        code(prop.type),
        code(prop.fallback),
        cell(prop.note),
      ])
    ),
    "",
  ];
};

const usage = ({ files, isDefault, name, overrides }) => {
  const from = `"./${files[0].name.replace(/\.tsx$/, "")}"`;
  if (overrides.length > 0) {
    const [first] = overrides;
    return [
      `import { ${overrides.join(", ")} } from ${from};`,
      "",
      "// Wrap your own component, then use the wrapped one in its place.",
      `const Wrapped = ${first}(YourComponent);`,
    ];
  }
  return [
    isDefault
      ? `import ${name} from ${from};`
      : `import { ${name} } from ${from};`,
    "",
    `<${name} />`,
  ];
};

/** The words about the files: what they are, and what goes with them. */
const filesLine = (files, own) => {
  const [first] = files;
  if (files.length === 1) {
    return `\`${first.name}\` is plain React, with nothing from Framer in it. **Copy** puts it on your clipboard, **Download** saves it, and **View code** shows it here.`;
  }
  const inner = files.filter(({ name }) => name.endsWith(".tsx")).length - own;
  const parts = [
    listed(files.slice(0, own).map(({ name }) => name)),
    files.some(({ name }) => name.endsWith(".css")) ? "the styles" : "",
    inner > 0
      ? `the ${inner === 1 ? "component" : `${inner} components`} inside it`
      : "",
  ].filter(Boolean);
  const all =
    parts.length > 1
      ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`
      : parts[0];
  return `Plain React, with nothing from Framer in it. **Download all** saves ${all} as one zip. Keep the files in the same folder.`;
};

/** Some overrides look for the elements they work on by name. */
const layerNote = ({ files, overrides }) =>
  overrides.length > 0 && files[0].src.includes("data-layer=")
    ? [
        'It finds the elements it works on by their `data-layer` attribute, so give yours the names listed at the top of the file, such as `<div data-layer="…">`.',
        "",
      ]
    : [];

/** @param {ReactVersion} made */
export const reactBlock = (made) => {
  const { files, notes, packages, props } = made;
  const lines = [
    START,
    filesLine(files, made.own ?? 1),
    "",
    "```tsx",
    ...usage(made),
    "```",
    "",
    ...layerNote(made),
  ];
  if (packages.length > 0) {
    lines.push(
      `It also needs ${listed(packages)}: \`npm install ${packages.join(" ")}\`.`,
      ""
    );
  }
  if (files.some(({ name }) => name === "tokens.css")) {
    lines.push(
      '`tokens.css` has the viaskai colors, light and dark, the fonts and the text styles. Dark follows the visitor\'s system; put `data-theme="light"` or `data-theme="dark"` on any element to choose.',
      ""
    );
  }
  if (notes.length > 0) {
    lines.push("Left out:", "", ...notes.map((note) => `- ${note}`), "");
  }
  if (props.length > 0) {
    lines.push(...propsTable(props));
  }
  lines.push(END);
  return lines.join("\n");
};

const widget = (files) =>
  WIDGET.replace("__FILES__", () => JSON.stringify(files));

/** The code section for a page that has none yet. @param {ReactVersion} made */
export const reactSection = (made) =>
  [
    "## Code",
    "",
    reactBlock(made),
    "",
    "<ComponentCode />",
    "",
    widget(made.files),
  ].join("\n");

/**
 * The page with its code section holding the React version. A page that has
 * no code section gets one at the end.
 * @param {string} page
 * @param {ReactVersion} made
 */
export const withReact = (page, made) => {
  if (!WIDGET_CODE.test(page)) {
    return `${page.trimEnd()}\n\n${reactSection(made)}\n`;
  }
  const block = reactBlock(made);
  const worded = BLOCK.test(page)
    ? page.replace(BLOCK, () => block)
    : page.replace(
        OLD_WORDS,
        (_, words) =>
          `${words ? "## Code\n\n" : ""}${block}\n\n<ComponentCode />`
      );
  return worded.replace(WIDGET_CODE, () => widget(made.files));
};

const CODE_SECTION = /\n*## Code\n\n(?:(?!\n## )[\s\S])*?<ComponentCode \/>\n*/;

/**
 * The page with its code section taken out and its settings kept, for a
 * component whose code isn't ours to publish.
 */
export const withoutCode = (page) =>
  WIDGET_CODE.test(page)
    ? `${page
        .replace(CODE_SECTION, "\n\n")
        .replace(WIDGET_CODE, "")
        .trimEnd()}\n`
    : page;

/** One version for a page that covers several files, each with its own words. */
export const joinReact = (versions) => {
  const [first, ...rest] = versions;
  if (rest.length === 0) {
    return first;
  }
  const files = new Map(
    versions.flatMap((made) => made.files.map((file) => [file.name, file]))
  );
  const own = versions.map((made) => made.files[0]);
  return {
    ...first,
    files: [
      ...own,
      ...[...files.values()].filter((file) => !own.includes(file)),
    ],
    notes: [...new Set(versions.flatMap(({ notes }) => notes))],
    own: own.length,
    packages: [...new Set(versions.flatMap(({ packages }) => packages))].sort(),
  };
};
