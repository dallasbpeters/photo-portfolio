import { readFileSync } from "node:fs";
import path from "node:path";

const COMMENTS = /^(\/\/.*|\/\*\*[\s\S]*?\*\/)\n/gm;
const EXPORTS = /^export /gm;
const LINE_STARTS = /^(?=.)/gm;

/** What files.mjs does, as code that can sit inside the widget. */
const makers = () =>
  readFileSync(path.join(import.meta.dirname, "files.mjs"), "utf8")
    .replace(COMMENTS, "")
    .replace(EXPORTS, "")
    .replace(LINE_STARTS, "  ")
    .trim();

/**
 * The download buttons, with all the copy inside them. The files are made in
 * the browser when someone clicks. Write no comments in here or in files.mjs:
 * Mintlify's deploy step moves them, and the page stops showing.
 */
export const downloadWidget = (
  content
) => `export const SiteContentFiles = () => {
  const content = ${JSON.stringify(content)};
  ${makers()}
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
  const files = [
    {
      label: "Excel",
      note: "One sheet with all of it, then one for each part of the site",
      go: () => save("viaskai-site-content.xlsx", toXlsx(content), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    },
    {
      label: "CSV",
      note: "One row for each piece of text",
      go: () => save("viaskai-site-content.csv", [toCsv(content)], "text/csv;charset=utf-8"),
    },
    {
      label: "JSON",
      note: "Page, section and items, ready for code",
      go: () => save("viaskai-site-content.json", [JSON.stringify(content, null, 2)], "application/json"),
    },
    {
      label: "Markdown",
      note: "One file to read, in page order",
      go: () => save("viaskai-site-content.md", [toMarkdown(content)], "text/markdown;charset=utf-8"),
    },
  ];
  return (
    <div className="not-prose my-6 grid gap-3 sm:grid-cols-2">
      {files.map(({ go, label, note }) => (
        <button key={label} type="button" onClick={go} className="flex flex-col items-start rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-3 text-left cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800">
          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{"Download " + label}</span>
          <span className="text-sm text-zinc-600 dark:text-zinc-400">{note}</span>
        </button>
      ))}
    </div>
  );
};
`;
