/**
 * Takes the pictures on the components site's Framer pages
 * (docs/components-site/framer) from the viaskai Framer project, so they show
 * each component as it is now. Runs after docs-framer.mjs in the nightly
 * workflow, and takes a picture again only when its component changed.
 *
 * A canvas component is pictured in its first variant. A code file is
 * pictured where the project uses it: docs-framer-shots.json's `targets` says
 * where, or why not (`skip`), and a file that isn't listed is found by its
 * first use. One that is used nowhere has nothing to picture, and the run
 * says so.
 *
 * To keep a picture of your own on a page, replace the image in the Mintlify
 * editor: the sync leaves a page alone once it stops showing the sync's file.
 *
 *   FRAMER_API_KEY=... node scripts/docs-framer-shots.mjs [slug ...]
 *
 * With names, it takes those pictures again whether they changed or not.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { eachOf } from "./docs-framer-read.mjs";
import { framed } from "./docs-framer-shots-frame.mjs";
import {
  IMAGE_DIR,
  markOf,
  needsShot,
  shotsText,
  withShot,
} from "./docs-framer-shots-pages.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const SITE = path.join(ROOT, "docs", "components-site");
const PAGES = path.join(SITE, "framer");
const IMAGES = path.join(SITE, IMAGE_DIR);
const SHOTS = path.join(ROOT, "scripts", "docs-framer-shots.json");
const LIMIT = 90_000;
const MODULE = /https:\/\/framerusercontent\.com\/modules\/[\w./-]+/;

const key = process.env.FRAMER_API_KEY;
if (!key) {
  console.log("FRAMER_API_KEY isn't set, so there are no pictures to take.");
  process.exit(0);
}

const load = async (name, given) =>
  await import(given ? pathToFileURL(given).href : name);
const { connect } = await load("framer-api", process.env.FRAMER_API_MODULE);
const { default: sharp } = await load("sharp", process.env.SHARP_MODULE);

const manifest = JSON.parse(
  readFileSync(path.join(ROOT, "scripts", "docs-framer.json"), "utf8")
);
const shots = JSON.parse(readFileSync(SHOTS, "utf8"));
const asked = new Set(process.argv.slice(2));
mkdirSync(IMAGES, { recursive: true });

const framer = await connect(manifest.project, key);

const components = new Map(
  (await framer.getNodesWithType("ComponentNode")).map((node) => [
    node.id,
    node,
  ])
);
const instances = await framer.getNodesWithType("ComponentInstanceNode");
const codeFiles = new Map(
  (await framer.getCodeFiles()).map((file) => [file.path, file])
);

/** The version Framer compiled last, which changes with the component. */
const versionOf = async ({ insertURL }) => {
  const response = await fetch(insertURL);
  if (!response.ok) {
    throw new Error(`${response.status} for its code`);
  }
  return (await response.text()).match(MODULE)?.[0];
};

/** What a page's picture shows: a node, and the mark it had this time. */
const targetFor = async (slug) => {
  const target = shots.targets[slug] ?? {};
  if (target.skip) {
    return null;
  }
  const component = components.get(target.component ?? manifest.canvas?.[slug]);
  if (component) {
    const [variant] = await component.getChildren();
    return { mark: markOf(await versionOf(component)), node: variant };
  }
  const files = (manifest.pages[slug] ?? [])
    .map((filePath) => codeFiles.get(filePath))
    .filter(Boolean);
  const node = target.node
    ? await framer.getNode(target.node)
    : instances.find(
        ({ componentIdentifier, visible }) =>
          visible !== false &&
          files.some(({ id }) => componentIdentifier.includes(id))
      );
  if (!node) {
    return null;
  }
  return {
    around: target.around,
    mark: markOf(
      files.map(({ content }) => content),
      node.id,
      node.controls ?? null,
      target
    ),
    node,
  };
};

/** The breakpoint a node on a page sits in, or null inside a component. */
const breakpointOf = async (node) => {
  let current = node;
  while (current && !current.isBreakpoint) {
    current = await current.getParent();
  }
  return current ?? null;
};

/** A picture, asked for again in a smaller size if Framer runs out of time. */
const picture = async (id, options) => {
  try {
    return (await framer.screenshot(id, { format: "png", ...options })).data;
  } catch (error) {
    if (options.scale === 1) {
      throw error;
    }
    return await picture(id, { ...options, scale: 1 });
  }
};

const opened = new Map();

/** Framer only measures a page it has open, and picturing a bit opens it. */
const open = (page) => {
  if (!opened.has(page.id)) {
    const clip = { height: 10, width: 10, x: 0, y: 0 };
    opened.set(page.id, picture(page.id, { clip, scale: 1 }));
  }
  return opened.get(page.id);
};

/**
 * A node on a page is cut out of a picture of the whole page. On its own,
 * Framer pictures it with the site's fixed menu over it.
 */
const shoot = async ({ around = 0, node }) => {
  const page = await breakpointOf(node);
  if (!page) {
    const rect = await node.getRect();
    const cssWidth = rect?.width || 800;
    const scale = cssWidth >= 800 ? 1 : 2;
    return { cssWidth, data: await picture(node.id, { scale }) };
  }
  await open(page);
  const [rect, outer] = await Promise.all([node.getRect(), page.getRect()]);
  const y = Math.max(0, rect.y - outer.y);
  const x = Math.max(0, rect.x - outer.x);
  const clip = {
    height: Math.min(rect.height + around, outer.height - y, 2000),
    width: Math.min(rect.width, outer.width - x),
    x,
    y,
  };
  const data = await picture(page.id, { clip, scale: 1 });
  return { cssWidth: clip.width, data };
};

const slugs = [
  ...Object.keys(manifest.pages),
  ...Object.keys(manifest.canvas ?? {}),
];
let count = 0;

/** Takes one page's picture if it needs one, and says what it did. */
const take = async (slug) => {
  const file = path.join(PAGES, `${slug}.mdx`);
  if (!existsSync(file)) {
    return;
  }
  const image = path.join(IMAGES, `${slug}.webp`);
  const page = readFileSync(file, "utf8");
  const target = await targetFor(slug);
  if (!target) {
    const why = shots.targets[slug]?.skip ?? "nothing in the project uses it";
    return `no picture, ${why}`;
  }
  const { mark } = target;
  const hasFile = existsSync(image);
  if (
    !(
      asked.has(slug) ||
      needsShot({ hasFile, mark, page, slug, taken: shots.taken })
    )
  ) {
    return;
  }
  const { cssWidth, data } = await shoot(target);
  const made = await framed(sharp, data, cssWidth);
  if (!made) {
    return "no picture, it came out empty";
  }
  writeFileSync(image, made);
  if (shots.taken[slug] === undefined) {
    writeFileSync(file, withShot(page, slug));
  }
  shots.taken[slug] = mark;
  count += 1;
  return `${Math.round(cssWidth)} px wide`;
};

/** `work`, or an error once it has taken too long. */
const inTime = async (work) => {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Framer took too long")), LIMIT);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
};

try {
  await eachOf(
    slugs.filter((slug) => asked.size === 0 || asked.has(slug)),
    async (slug) => {
      const result = await inTime(take(slug)).catch(
        (error) => `no new picture, ${error.message}`
      );
      if (result) {
        console.log(`${slug}: ${result}.`);
      }
    }
  );
} finally {
  await framer.disconnect();
}

writeFileSync(SHOTS, shotsText(shots));
console.log(
  count === 0 ? "Every picture is up to date." : `Took ${count} pictures.`
);
// A picture Framer never sent would keep the run open.
process.exit(0);
