// Writes the published viaskai animations into the Mintlify page docs/components-site/rive-animations.mdx.
//
// The page has a part between two markers that this file owns:
//   {/* rive-scenes:start ... */}  ...  {/* rive-scenes:end */}
// Each run replaces that part with one section per published animation (a player and a download
// link) and the table of artboard and state machine names. Everything outside the markers is
// written by hand and is left as it is.
//
// The page goes live on the docs site once it is committed and pushed.

import fs from "node:fs";
import path from "node:path";

const START = "{/* rive-scenes:start: written by scripts/publish-rives.mjs. Change the script, not this part. */}";
const END = "{/* rive-scenes:end */}";

/** What each animation is. Anything not here gets its feature name and the usual names. */
const SCENES = {
  "viaskai-intro": {
    title: "Evidence to manuscript",
    text: "Scattered evidence lines up, passes through the brackets and becomes a manuscript. It plays once and stops on the finished page.",
    label: "Tables, charts and papers line up and become one manuscript between two brackets.",
    stateMachine: "State Machine 1",
    artboards: ["Hero"],
  },
  "viaskai-approve-the-findings": {
    title: "Approve the findings",
    text: "Three findings come out of the tables, one at a time. It shows the story first, then it’s the visitor’s turn: drag the small tile onto the page to approve a finding, or away from it to reject it.",
    label: "Findings come out of tables one at a time. Approved ones become lines on a page.",
    ratio: "1600 / 936",
    artboards: ["Hero"],
  },
  "viaskai-nothing-goes-out-unapproved": {
    title: "Nothing goes out unapproved",
    text: "A finished manuscript waits in a case until someone approves it. Press and hold the round seal, or use the buttons.",
    label: "A manuscript stays in a closed case. Once it is approved, it comes out as a Word file and a PDF.",
    approve: true,
    artboards: ["Hero"],
  },
  "viaskai-show-them-the-table": { title: "Show them the table", artboards: ["Hero"] },
  "viaskai-three-pages-of-comments": { title: "Three pages of comments", artboards: ["Hero"] },
  // One file with every story in it. Each story is its own pair of artboards, "<story>/Hero" and
  // "<story>/Phone", so the page plays each story's Hero by name. A file like this has no "Hero".
  "viaskai-stories": {
    title: "Stories",
    text: "One file holds every story. Each story is its own artboard, named after the story.",
    stories: [
      ["intro", "Evidence to manuscript", "State Machine 1"],
      ["approve-the-findings", "Approve the findings"],
      ["full-text", "Full text"],
      ["literature-search", "Literature search"],
      ["results-and-findings", "Results and findings"],
      ["roles-and-approvals", "Roles and approvals"],
      ["show-them-the-table", "Show them the table"],
      ["study-files", "Study files"],
      ["team-collaboration", "Team collaboration"],
      ["three-pages-of-comments", "Three pages of comments"],
      ["ai-drafting", "AI drafting"],
      ["nothing-goes-out-unapproved", "Nothing goes out unapproved"],
      ["projects", "Projects"],
      ["proposals", "Proposals"],
    ],
  },
};

/** The order on the page: the three first scenes, then the features, then the rest by name. */
const FIRST = ["viaskai-intro", "viaskai-approve-the-findings", "viaskai-nothing-goes-out-unapproved"];

/** The page, found by walking up from this script to the folder that holds docs/components-site. */
export function docsPage(from = import.meta.dirname) {
  let dir = from;
  for (;;) {
    const page = path.join(dir, "docs", "components-site", "rive-animations.mdx");
    if (fs.existsSync(page)) {
      return page;
    }
    const up = path.dirname(dir);
    if (up === dir) {
      return null;
    }
    dir = up;
  }
}

/**
 * A prop as Mintlify wants it in a page: a plain quoted value. It takes no
 * `{"..."}` expressions there, and no bare boolean props.
 */
const attr = (v) => `"${String(v).replaceAll('"', "&quot;")}"`;

function storyScenes(name, entry, known) {
  return [
    `## ${known.title}`,
    "",
    ...(known.text ? [known.text, ""] : []),
    ...known.stories.flatMap(([story, title, machine]) => [
      `### ${title}`,
      "",
      `<RiveScene artboard=${attr(`${story}/Hero`)} file=${attr(name)} label=${attr(`${title}: an animated viaskai story.`)} src=${attr(entry.url)} stateMachine=${attr(machine ?? "Main")} />`,
      "",
    ]),
    `[Download ${name}.riv](${entry.url})`,
    "",
  ].join("\n");
}

function scene(name, entry) {
  const known = SCENES[name] ?? {};
  if (known.stories) {
    return storyScenes(name, entry, known);
  }
  const title = known.title ?? entry.feature ?? name;
  const label = known.label ?? `${title}: an animated viaskai scene.`;
  const props = [
    known.approve ? "approve={true}" : "",
    `file=${attr(name)}`,
    `label=${attr(label)}`,
    known.ratio ? `ratio=${attr(known.ratio)}` : "",
    `src=${attr(entry.url)}`,
    `stateMachine=${attr(known.stateMachine ?? "Main")}`,
  ].filter(Boolean);
  return [
    `## ${title}`,
    "",
    ...(known.text ? [known.text, ""] : []),
    `<RiveScene ${props.join(" ")} />`,
    "",
    `[Download ${name}.riv](${entry.url})`,
    "",
  ].join("\n");
}

function namesTable(names) {
  const rows = names.map((name) => {
    const known = SCENES[name] ?? {};
    if (known.stories) {
      return `| \`${name}.riv\` | \`<story>/Hero\`, \`<story>/Phone\` (\`show-them-the-table/Phone 2\`) | \`Main\` (\`intro\`: \`State Machine 1\`) | 1600 × 960 |`;
    }
    const boards = (known.artboards ?? ["Hero", "Phone"]).map((b) => `\`${b}\``).join(", ");
    const size = known.ratio ? known.ratio.replace(" / ", " × ") : "1600 × 960";
    return `| \`${name}.riv\` | ${boards} | \`${known.stateMachine ?? "Main"}\` | ${size} |`;
  });
  return [
    "## Names to use",
    "",
    "A player needs the artboard and the state machine by name, spelled as they are here. Phone is 900 × 960.",
    "",
    "| File | Artboards | State machine | Hero size |",
    "| --- | --- | --- | --- |",
    ...rows,
    "",
    "The dark grid is part of each scene, so nothing needs to sit behind it.",
  ].join("\n");
}

/** The part between the markers, for the animations in the list of published files. */
export function scenesBlock(book, order = []) {
  const names = Object.keys(book).filter((n) => book[n]?.url);
  const rank = (n) => {
    const first = FIRST.indexOf(n);
    if (first >= 0) {
      return first;
    }
    const feature = order.indexOf(n);
    return feature >= 0 ? 100 + feature : 1000;
  };
  names.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  return [START, "", ...names.map((n) => scene(n, book[n])), namesTable(names), "", END].join("\n");
}

/**
 * Puts the published animations into the page. Returns what happened, in words.
 * With dry, it only says what it would do.
 */
export function writeDocs(book, { order = [], dry = false } = {}) {
  const page = docsPage();
  if (!page) {
    return "The docs page rive-animations.mdx was not found, so the docs were not changed.";
  }
  const text = fs.readFileSync(page, "utf8");
  const a = text.indexOf(START);
  const b = text.indexOf(END);
  if (a < 0 || b < a) {
    return `${page} has no rive-scenes markers, so the docs were not changed.`;
  }
  const next = text.slice(0, a) + scenesBlock(book, order) + text.slice(b + END.length);
  if (next === text) {
    return "The docs page already lists these addresses.";
  }
  if (dry) {
    return `The docs page ${page} would be updated.`;
  }
  fs.writeFileSync(page, next);
  return `Updated the docs page ${page}. Commit and push it to put it on the docs site.`;
}
