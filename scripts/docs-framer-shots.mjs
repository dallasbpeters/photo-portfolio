/**
 * Takes the pictures on the components site's Framer pages
 * (docs/components-site/framer) from the viaskai Framer project, so they show
 * each component as it is now. Runs after docs-framer.mjs in the nightly
 * workflow, and takes a picture again only when its component changed.
 *
 * A component is pictured where a page of the site uses it, with its real
 * words, or else in its first variant. A code file that nothing uses has
 * nothing to picture, and the run says so. In docs-framer-shots.json,
 * `targets` picks another place for a page (`node`), another component
 * (`component`), its first variant (`alone`), how much of a tall one to show
 * (`tallest`) or how much of the page under it (`around`), or no picture
 * (`skip`, with the reason).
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
import { findPart } from "./docs-framer-shots-find.mjs";
import { framed } from "./docs-framer-shots-frame.mjs";
import {
  IMAGE_DIR,
  markOf,
  needsShot,
  shotsText,
  withShot,
} from "./docs-framer-shots-pages.mjs";
import { isOnPage, readUses, usesOf } from "./docs-framer-shots-uses.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const SITE = path.join(ROOT, "docs", "components-site");
const PAGES = path.join(SITE, "framer");
const IMAGES = path.join(SITE, IMAGE_DIR);
const SHOTS = path.join(ROOT, "scripts", "docs-framer-shots.json");
const LIMIT = 120_000;
const TALLEST = 2000;
const EDGE = 12;
const SMALL = 900;
const PARALLEL = 3;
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

/** A picture, asked for once more in the plain size if Framer fails. */
const picture = async (id, { clip, scale }) => {
  try {
    return (await framer.screenshot(id, { clip, format: "png", scale })).data;
  } catch {
    return (await framer.screenshot(id, { clip, format: "png", scale: 1 }))
      .data;
  }
};

const gray = async (png) => {
  const { data, info } = await sharp(png)
    .flatten({ background: "#ffffff" })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, height: info.height, width: info.width };
};

const pages = new Map();

/** The whole page a part is on, drawn once for all the parts on it. */
const pageOf = (host) => {
  if (!pages.has(host.id)) {
    pages.set(host.id, picture(host.id, { scale: 1 }).then(gray));
  }
  return pages.get(host.id);
};

/**
 * The picture of a part. One inside a component is drawn as it is; one on a
 * page is cut out of the page, where the menu isn't over it.
 */
const shoot = async ({ around, host, node, tallest }) => {
  if (!host.isBreakpoint) {
    const single = await picture(node.id, { scale: 1 });
    const { height, width } = await sharp(single).metadata();
    const clip = { height: Math.min(height, tallest), width, x: 0, y: 0 };
    const scale = width < SMALL ? 2 : 1;
    return { cssWidth: width, data: await picture(node.id, { clip, scale }) };
  }
  const [page, part] = await Promise.all([
    pageOf(host),
    picture(node.id, { scale: 1 }).then(gray),
  ]);
  const at = node.id === host.id ? { x: 0, y: 0 } : findPart(page, part);
  if (!at) {
    return null;
  }
  const edge = part.width < SMALL ? EDGE : 0;
  const x = Math.max(0, at.x - edge);
  const y = Math.max(0, at.y - edge);
  const clip = {
    height: Math.min(part.height + 2 * edge + around, page.height - y, tallest),
    width: Math.min(part.width + 2 * edge, page.width - x),
    x,
    y,
  };
  const isBig = page.height > 4000 || clip.width >= SMALL;
  const data = await picture(host.id, { clip, scale: isBig ? 1 : 2 });
  return { cssWidth: clip.width, data };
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
  const node = kept ? await framer.getNode(kept) : null;
  let places = [];
  if (node) {
    places = [{ host: await hostOf(node), node }];
  } else if (component) {
    const [variant] = await component.getChildren();
    places = [
      ...(target.alone ? [] : usesOf(uses.filter(isOnPage), [component.id])),
      { host: variant, node: variant },
    ];
  } else {
    places = usesOf(
      uses,
      files.map(({ id }) => id)
    );
  }
  return {
    around: target.around ?? 0,
    mark: markOf(
      component
        ? await versionOf(component)
        : files.map(({ content }) => content),
      target
    ),
    places,
    tallest: target.tallest ?? TALLEST,
  };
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
  if (!target?.places.length) {
    const why = shots.targets[slug]?.skip ?? "nothing in the project uses it";
    return `no picture, ${why}`;
  }
  const { mark, places, ...how } = target;
  const hasFile = existsSync(image);
  const taken = shots.taken[slug];
  if (!(asked.has(slug) || needsShot({ hasFile, mark, page, slug, taken }))) {
    return;
  }
  for (const { host, node } of places) {
    const shot = await shoot({ ...how, host, node }).catch(() => null);
    const made = shot && (await framed(sharp, shot.data, shot.cssWidth));
    if (made) {
      writeFileSync(image, made);
      if (taken === undefined) {
        writeFileSync(file, withShot(page, slug));
      }
      shots.taken[slug] = { mark, node: node.id };
      count += 1;
      return `${Math.round(shot.cssWidth)} px wide, from ${node.id} in ${host.id}`;
    }
  }
  return `no picture, it didn't show in ${places.map(({ node }) => node.id).join(", ")}`;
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
    },
    PARALLEL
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
