/**
 * Takes the pictures on the components site's Framer pages
 * (docs/components-site/framer) from the viaskai Framer project, so they show
 * each component as it is now. Runs after docs-framer.mjs in the nightly
 * workflow, and takes a picture again only when its component changed.
 *
 * A component is pictured where the site uses it, with its real words. A
 * canvas component that nothing uses is pictured in its first variant; a code
 * file that nothing uses has nothing to picture, and the run says so. In
 * docs-framer-shots.json, `targets` picks another place for a page (`node`),
 * another component (`component`), the component by itself (`alone`), or no
 * picture (`skip`, with the reason).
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
import { findUse, readUses } from "./docs-framer-shots-uses.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const SITE = path.join(ROOT, "docs", "components-site");
const PAGES = path.join(SITE, "framer");
const IMAGES = path.join(SITE, IMAGE_DIR);
const SHOTS = path.join(ROOT, "scripts", "docs-framer-shots.json");
const LIMIT = 120_000;
const TALLEST = 2000;
const EDGE = 12;
const SMALL = 900;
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
const codeFiles = new Map(
  (await framer.getCodeFiles()).map((file) => [file.path, file])
);
const uses = await readUses(framer);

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

/** Framer only measures what it has open, and picturing a bit opens it. */
const open = (host) => {
  if (!opened.has(host.id)) {
    const clip = { height: 10, width: 10, x: 0, y: 0 };
    opened.set(host.id, picture(host.id, { clip, scale: 1 }));
  }
  return opened.get(host.id);
};

const NOWHERE = { height: 0, width: 0, x: 0, y: 0 };

/** Where a node sits in the page or component it is drawn in. */
const measure = async ({ host, node }) => {
  await open(host);
  const [rect, outer] = await Promise.all([node.getRect(), host.getRect()]);
  if (!(rect && outer)) {
    return { box: NOWHERE, hostHeight: 0, hostWidth: 0 };
  }
  const x = Math.max(0, rect.x - outer.x);
  const y = Math.max(0, rect.y - outer.y);
  return {
    box: {
      height: Math.min(rect.height, outer.height - y),
      width: Math.min(rect.width, outer.width - x),
      x,
      y,
    },
    hostHeight: outer.height,
    hostWidth: outer.width,
  };
};

/** The breakpoint or variant a node is drawn in. */
const hostOf = async (node) => {
  let current = node;
  for (;;) {
    const parent = await current.getParent();
    if (!parent || current.isBreakpoint || components.has(parent.id)) {
      return current;
    }
    current = parent;
  }
};

/** The version Framer compiled last, which changes with the component. */
const versionOf = async ({ insertURL }) => {
  const response = await fetch(insertURL);
  if (!response.ok) {
    throw new Error(`${response.status} for its code`);
  }
  return (await response.text()).match(MODULE)?.[0];
};

/** What the page's picture is made from, or null when there is nothing. */
const targetFor = async (slug) => {
  const target = shots.targets[slug] ?? {};
  if (target.skip) {
    return null;
  }
  const component = components.get(target.component ?? manifest.canvas?.[slug]);
  const files = (manifest.pages[slug] ?? [])
    .map((filePath) => codeFiles.get(filePath))
    .filter(Boolean);
  const kept = target.node ?? shots.taken[slug]?.node;
  let use;
  if (!target.alone) {
    const node = kept ? await framer.getNode(kept) : null;
    use = node
      ? { host: await hostOf(node), node }
      : await findUse({
          ids: component ? [component.id] : files.map(({ id }) => id),
          measure,
          uses,
        });
  }
  if (!(use || component)) {
    return null;
  }
  const [variant] = use ? [] : await component.getChildren();
  return {
    ...(use ?? { host: variant, node: variant }),
    around: target.around ?? 0,
    mark: markOf(
      component
        ? await versionOf(component)
        : files.map(({ content }) => content),
      use?.node.id ?? null,
      use?.node.controls ?? null,
      target
    ),
  };
};

const shoot = async ({ around, host, node }) => {
  const { box, hostHeight, hostWidth } = await measure({ host, node });
  const edge = box.width < SMALL ? EDGE : 0;
  const x = Math.max(0, box.x - edge);
  const y = Math.max(0, box.y - edge);
  const clip = {
    height: Math.min(box.height + 2 * edge + around, hostHeight - y, TALLEST),
    width: Math.min(box.width + 2 * edge, hostWidth - x),
    x,
    y,
  };
  const isBig = hostHeight > 4000 || clip.width >= SMALL;
  const data = await picture(host.id, { clip, scale: isBig ? 1 : 2 });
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
  const { mark, node } = target;
  const hasFile = existsSync(image);
  const taken = shots.taken[slug];
  if (!(asked.has(slug) || needsShot({ hasFile, mark, page, slug, taken }))) {
    return;
  }
  const { cssWidth, data } = await shoot(target);
  const made = await framed(sharp, data, cssWidth);
  if (!made) {
    return "no picture, it came out empty";
  }
  writeFileSync(image, made);
  if (taken === undefined) {
    writeFileSync(file, withShot(page, slug));
  }
  shots.taken[slug] = { mark, node: node.id };
  count += 1;
  return `${Math.round(cssWidth)} px wide, from ${node.id} in ${target.host.id}`;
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
