/**
 * The canvas half of the nightly Framer docs sync: components drawn on the
 * Framer canvas (not code files) get a page too, with their variants and a
 * plain React version made from the code Framer compiles for them. One that
 * has no React version yet lists the properties its instances take in Framer.
 *
 * Like the code pages, the words, pictures and links on a page are written by
 * hand and the sync never touches them; it rewrites only the part between the
 * `canvas-sync` markers. A page follows its component by the component's id,
 * so renaming the component in Framer keeps its page. Leftover template
 * components that nothing in the project uses are listed in
 * docs-framer.json's `canvasSkip` (id → name) and get no page.
 */

import { slugFor } from "./docs-framer-pages.mjs";
import { pageFiles, reactSection, withReact } from "./docs-framer-react.mjs";

const START = "{/* canvas-sync:start */}";
const END = "{/* canvas-sync:end */}";
const BLOCK =
  /\{\/\* canvas-sync:start \*\/\}[\s\S]*?\{\/\* canvas-sync:end \*\/\}/;
const PIPE = /\|/g;
const NEWLINES = /\s*\n\s*/g;
/** The words over the sync's part, as first written for use in Framer. */
const FRAMER_WORDS = `## Variants and properties

To use it, copy an instance from the viaskai Framer project and paste it into your page; the properties below show in the right-hand panel.
`;
const REACT_WORDS = "## Variants\n";

/** Framer's variable types, as a designer reads them in the properties panel. */
const TYPE_LABELS = {
  boolean: "Toggle",
  border: "Border",
  color: "Color",
  date: "Date",
  enum: "Options",
  file: "File",
  formattedText: "Rich text",
  image: "Image",
  link: "Link",
  number: "Number",
  string: "Text",
};

/**
 * A canvas component, as the sync reads it. `variables` is null when Framer
 * couldn't list them, so the page says so instead of showing an empty table.
 * @typedef {{ name: string, type: string, description?: string | null }} CanvasVariable
 * @typedef {{ id: string, name: string, variants: string[], variables: CanvasVariable[] | null }} CanvasComponent
 */

/** Text that is safe inside a Markdown table cell. */
const cell = (text) =>
  String(text ?? "")
    .replace(NEWLINES, " ")
    .replace(PIPE, "\\|")
    .trim();

/** The component's name as the pages show it: the last part of a "Cards/Belief" path. */
export const canvasTitle = (name) => name.split("/").at(-1).trim();

/** `Cards/BeliefCard` → `belief-card`, `FAQ Section` → `faq-section`. */
export const canvasSlugFor = (name) => slugFor(canvasTitle(name));

/**
 * The part of a page the sync writes: the component's name, its variants
 * and, until it has a React version, its properties in Framer.
 * @param {CanvasComponent} component
 */
export const canvasBlock = (
  { name, variants, variables },
  hasReact = false
) => {
  // Framer lists a variant's hover and pressed looks under the same name.
  const names = [...new Set(variants)].map(cell).join(", ");
  const lines = [
    START,
    `**Canvas component:** \`${canvasTitle(name)}\`${names ? ` · **Variants:** ${names}` : ""}`,
  ];
  if (hasReact) {
    return [...lines, END].join("\n");
  }
  lines.push("");
  if (variables === null) {
    lines.push(
      "Framer didn't list this component's properties on the last sync."
    );
  } else if (variables.length === 0) {
    lines.push(
      "This component has no properties; every instance looks the same."
    );
  } else {
    lines.push(
      "| Property | Type | Note |",
      "| --- | --- | --- |",
      ...variables.map(
        (v) =>
          `| ${cell(v.name)} | ${TYPE_LABELS[v.type] ?? "Other"} | ${cell(v.description)} |`
      )
    );
  }
  lines.push(END);
  return lines.join("\n");
};

/** The page with its sync part replaced by `block`, or the page as it was. */
export const withCanvasBlock = (page, block) =>
  BLOCK.test(page) ? page.replace(BLOCK, () => block) : page;

/** The sync part a page holds now, or null if it has none. */
export const pageCanvasBlock = (page) => page.match(BLOCK)?.[0] ?? null;

/**
 * The page for a canvas component that has none yet.
 * @param {CanvasComponent} component
 * @param {import("./docs-framer-react.mjs").ReactVersion} made
 */
export const newCanvasPage = (component, made) => {
  const title = canvasTitle(component.name);
  return [
    "---",
    `title: ${JSON.stringify(title)}`,
    `description: ${JSON.stringify("A canvas component in the viaskai Framer project.")}`,
    `keywords: ${JSON.stringify(["framer", "canvas", ...canvasSlugFor(component.name).split("-")])}`,
    "---",
    "",
    "<Note>The nightly sync added this page when the component showed up in the viaskai Framer project, so it has no picture or write-up yet.</Note>",
    "",
    REACT_WORDS,
    canvasBlock(component, true),
    "",
    reactSection(made),
    "",
  ].join("\n");
};

/** A documented page with its component as it is now. */
const withCanvas = (page, component, made) => {
  if (pageCanvasBlock(page) === null) {
    return page;
  }
  if (made) {
    const worded = page.replace(FRAMER_WORDS, () => REACT_WORDS);
    return withReact(
      withCanvasBlock(worded, canvasBlock(component, true)),
      made
    );
  }
  // With no React version this time, a page that has one keeps it.
  return pageFiles(page) ? page : withCanvasBlock(page, canvasBlock(component));
};

/**
 * Works out what the canvas half of the sync writes. `components` are the
 * project's canvas components, `manifest` is docs-framer.json (its `canvas`
 * maps a page's slug to a component id, and `canvasSkip` lists the ids that
 * get no page, and `canvasHold` the ones whose code stays off their page
 * because they started as someone else's paid layout), `pages` maps a canvas page's slug to its text, and `react`
 * maps a component's id to its React version. Returns the pages to rewrite,
 * the new pages, the manifest with them added, the documented components that
 * are gone, and the ones with no React version: a page that had one keeps it,
 * and a new component gets no page until it has one.
 * @param {{ components: CanvasComponent[], manifest: any, pages: Record<string, string>, react: Map<string, import("./docs-framer-react.mjs").ReactVersion> }} args
 */
export const planCanvas = ({ components, manifest, pages, react }) => {
  const canvas = manifest.canvas ?? {};
  const skip = manifest.canvasSkip ?? {};
  const hold = manifest.canvasHold ?? {};
  const byId = new Map(components.map((c) => [c.id, c]));
  const documented = new Set(Object.values(canvas));
  /** @type {Record<string, string>} */
  const updated = {};
  /** @type {{ slug: string, id: string }[]} */
  const missing = [];
  /** @type {string[]} */
  const unconverted = [];

  for (const [slug, id] of Object.entries(canvas)) {
    const page = pages[slug];
    const component = byId.get(id);
    if (!component) {
      missing.push({ id, slug });
      continue;
    }
    if (page === undefined) {
      continue;
    }
    const made = hold[id] === undefined ? react.get(id) : undefined;
    if (!(made || hold[id])) {
      unconverted.push(id);
    }
    const next = withCanvas(page, component, made);
    if (next !== page) {
      updated[slug] = next;
    }
  }

  const taken = new Set([
    ...Object.keys(manifest.pages ?? {}),
    ...Object.keys(canvas),
  ]);
  const created = [];
  const added = {};
  for (const component of [...components].sort((a, b) =>
    a.name.localeCompare(b.name)
  )) {
    if (documented.has(component.id) || skip[component.id] !== undefined) {
      continue;
    }
    const made = react.get(component.id);
    if (!made) {
      unconverted.push(component.id);
      continue;
    }
    const base = canvasSlugFor(component.name) || component.id.toLowerCase();
    let slug = base;
    for (let n = 2; taken.has(slug) || slug === "overview"; n += 1) {
      slug = `${base}-${n}`;
    }
    taken.add(slug);
    added[slug] = component.id;
    created.push({
      content: newCanvasPage(component, made),
      path: `${canvasTitle(component.name)} (canvas)`,
      slug,
      title: canvasTitle(component.name),
    });
  }

  return {
    created,
    manifest: {
      ...manifest,
      canvas: { ...canvas, ...added },
      canvasSkip: skip,
    },
    missing,
    unconverted,
    updated,
  };
};
