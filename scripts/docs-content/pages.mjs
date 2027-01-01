import { labelOf, textOf } from "./files.mjs";
import { downloadWidget } from "./widget.mjs";

/**
 * The site content as docs pages: one page here for each page on the demo
 * site, in the same order, with every section as a table.
 */

const LINKS = [
  ["linkText", "link"],
  ["secondLinkText", "secondLink"],
];
const LINK_KEYS = new Set(LINKS.flat());

const SEARCH = "Search and sharing";

/** The menu's first group. */
export const START_GROUP = { group: "Intro", pages: ["start"] };

/** Text for a table cell. The copy's own **bold** is kept. */
const cellText = (value) =>
  (Array.isArray(value) ? value.map((point) => `• ${point}`) : [textOf(value)])
    .join("\n")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("{", "&#123;")
    .replaceAll("}", "&#125;")
    .replaceAll("|", "\\|")
    .replaceAll("$", "\\$")
    .replaceAll("\n", "<br />");

const address = (site, link) => (link.startsWith("/") ? site + link : link);

const cell = (value) =>
  typeof value === "string" && value.startsWith("https://")
    ? `[${value}](${value})`
    : cellText(value);

/** A button and where it goes, as one thing. */
const linkCells = (site, fields) =>
  LINKS.filter(([, link]) => fields[link]).map(([text, link]) => {
    const to = `[${fields[link]}](${address(site, fields[link])})`;
    return fields[text] ? `${cellText(fields[text])}<br />${to}` : to;
  });

const row = (cells) => `| ${cells.join(" | ")} |`;

const htmlRow = (tag, cells) => [
  "    <tr>",
  ...cells.map((text) => `      <${tag}>${text}</${tag}>`),
  "    </tr>",
];

/** As Mintlify's editor writes a table once a column has been resized. */
const sizedTable = (header, rows, widths) =>
  [
    "<table>",
    "  <colgroup>",
    ...widths.map((width) => `    <col width="${width}" />`),
    "  </colgroup>",
    "  <thead>",
    ...htmlRow("th", header),
    "  </thead>",
    "  <tbody>",
    ...rows.flatMap((cells) => htmlRow("td", cells)),
    "  </tbody>",
    "</table>",
  ]
    .join("\n")
    .replaceAll("\\|", "|")
    .replaceAll("\\$", "$");

const table = (header, rows, widths) =>
  widths
    ? sizedTable(header, rows, widths)
    : [row(header), row(header.map(() => "---")), ...rows.map(row)].join("\n");

const fieldsTable = (site, fields, widths) =>
  table(
    ["Field", "Text"],
    [
      ...Object.entries(fields)
        .filter(([key]) => !LINK_KEYS.has(key))
        .map(([key, value]) => [labelOf(key), cell(value)]),
      ...linkCells(site, fields).map((to) => ["Link", to]),
    ],
    widths
  );

const itemsTable = (site, items, widths) => {
  const keys = [...new Set(items.flatMap((item) => Object.keys(item)))].filter(
    (key) => !LINK_KEYS.has(key)
  );
  const linked = items.some((item) => item.link);
  return table(
    [...keys.map(labelOf), ...(linked ? ["Link"] : [])],
    items.map((item) => [
      ...keys.map((key) => (item[key] ? cell(item[key]) : "")),
      ...(linked ? [linkCells(site, item).join("<br />")] : []),
    ]),
    widths
  );
};

const sectionPart = (site, section, widths) =>
  [
    `## ${section.name}`,
    section.fields && fieldsTable(site, section.fields, widths?.fields),
    section.items && itemsTable(site, section.items, widths?.items),
  ]
    .filter(Boolean)
    .join("\n\n");

const front = (title, description) =>
  `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\n---`;

const contentPage = (site, page, widths = {}) => {
  const where = site.replace("https://", "") + page.path;
  const onPage = page.path !== "/404" && page.path !== "/success";
  const about = page.seo
    ? `The text on the ${page.name} page, in the order it appears.`
    : "The text that shows on every page: banner, menus, footer and sign-up form.";
  return `${[
    front(page.name, about),
    onPage && page.seo
      ? `See it in place on the demo: [${where}](${site}${page.path}).`
      : "",
    ...page.sections.map((section) =>
      sectionPart(site, section, widths[section.name])
    ),
    page.seo &&
      `## ${SEARCH}\n\nWhat search engines and link previews show.\n\n${fieldsTable(site, page.seo, widths[SEARCH]?.fields)}`,
  ]
    .filter(Boolean)
    .join("\n\n")}\n`;
};

const overviewPage = (content) =>
  `${[
    front(
      "Overview",
      "All the text on the viaskai and Pretext site, to read or download."
    ),
    "All the text on the demo site, page by page and in the order it appears. Read it here, or download the lot in the format that suits you.",
    "<SiteContentFiles />",
    "Need another format, or want to pull it from Airtable instead? Tell me and I'll set it up.",
    "## What's in the files",
    "Every file has the same text. In the JSON, each page has its `path`, its `seo` title and description, and its `sections`. A section has `fields` for one-off text and `items` for anything that repeats, such as cards, steps and questions.",
    "## Pages",
    table(
      ["Page", "On the demo", "Sections"],
      content.pages.map((page) => [
        `[${page.name}](/site-content/${page.slug})`,
        page.seo ? `[${page.path}](${content.site}${page.path})` : "Every page",
        String(page.sections.length),
      ])
    ),
  ].join("\n\n")}\n\n${downloadWidget(content)}`;

/**
 * Each docs page's file name and text. Columns (columns.json) holds the widths
 * set by hand in Mintlify's editor, by page, section and table.
 */
export const contentPages = (content, columns = {}) => [
  ["overview.mdx", overviewPage(content)],
  ...content.pages.map((page) => [
    `${page.slug}.mdx`,
    contentPage(content.site, page, columns[page.slug]),
  ]),
];

/** The menu: pages that share a group, such as Features, fold into one. */
export const contentGroup = (content) => {
  const pages = ["site-content/overview"];
  const groups = new Map();
  for (const page of content.pages) {
    const id = `site-content/${page.slug}`;
    const same = content.pages.filter((other) => other.group === page.group);
    if (same.length === 1) {
      pages.push(id);
    } else if (groups.has(page.group)) {
      groups.get(page.group).pages.push(id);
    } else {
      const group = { group: page.group, pages: [id] };
      groups.set(page.group, group);
      pages.push(group);
    }
  }
  return { group: "Site content", pages };
};
