/**
 * Keeps the components site's Framer pages (docs/components-site/framer) in
 * step with the viaskai Framer project. Reads every code file through
 * Framer's Server API and turns it into plain React (scripts/framer-react),
 * with no Framer props or imports and every style kept. Newer components go
 * into the pages that document them, and a new one gets a page of its own, so
 * a component added in Framer shows up in the docs the next morning. Brand
 * kit files and files built from the Pretext app are left out
 * (docs-framer.json's `ignore`).
 *
 * The words, pictures and links on a page are written by hand, and the sync
 * never touches them; it rewrites only the code section. A documented file
 * that is moved into a folder in Framer keeps its page; one that is gone from
 * Framer is reported, and its page stays.
 *
 * Canvas components (drawn in Framer, not code) get a page too: see
 * docs-framer-canvas.mjs. Reading the canvas is kept apart, so if Framer
 * won't list it the code pages still sync. A component is published only
 * when its React version passes a type check and renders outside Framer;
 * until then its page stays as it was, and the run says why.
 *
 * Needs FRAMER_API_KEY, the project's Server API key (Site Settings >
 * General in Framer). The nightly workflow (.github/workflows/docs-framer.yml)
 * runs it and commits what changed.
 *
 *   FRAMER_API_KEY=... node scripts/docs-framer.mjs
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { planCanvas } from "./docs-framer-canvas.mjs";
import {
  orphanFiles,
  planSync,
  withNavPages,
  withNavPagesText,
  withOverviewRows,
} from "./docs-framer-pages.mjs";
import {
  readModules,
  readProject,
  withCompiledIds,
  withUsedColors,
} from "./docs-framer-read.mjs";
import { checkFiles } from "./framer-react/check.mjs";
import { convertAll } from "./framer-react/index.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const SITE = path.join(ROOT, "docs", "components-site");
const DIR = path.join(SITE, "framer");
const MANIFEST = path.join(ROOT, "scripts", "docs-framer.json");

const key = process.env.FRAMER_API_KEY;
if (!key) {
  console.log("FRAMER_API_KEY isn't set, so there's nothing to sync.");
  process.exit(0);
}

const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));

// The workflow installs framer-api on its own, outside the app's
// dependencies, and says where with FRAMER_API_MODULE.
const moduleUrl = process.env.FRAMER_API_MODULE
  ? pathToFileURL(process.env.FRAMER_API_MODULE).href
  : "framer-api";
const { connect } = await import(moduleUrl);

const framer = await connect(manifest.project, key);
/** The project's canvas components, or null when Framer won't list them. */
const readCanvas = async () => {
  try {
    const nodes = await framer.getNodesWithType("ComponentNode");
    // Each component is read on its own, so one that Framer won't describe
    // still gets its page.
    return await Promise.all(
      nodes.map(async (node) => {
        const variants = await node
          .getChildren()
          .then((children) =>
            children.map((child) => child.name).filter(Boolean)
          )
          .catch(() => []);
        // canvasBlock says so when the properties couldn't be listed.
        const variables = await node
          .getVariables()
          .then((list) =>
            list.map((v) => ({
              description: v.description ?? null,
              name: v.name,
              type: v.type,
            }))
          )
          .catch(() => null);
        return {
          id: node.id,
          insertURL: node.insertURL,
          name: node.name ?? node.componentName ?? node.id,
          variables,
          variants,
        };
      })
    );
  } catch (error) {
    console.warn(
      `Couldn't read the canvas components, so their pages were left as they are: ${error.message}`
    );
    return null;
  }
};

let codeFiles;
let components;
let project;
try {
  codeFiles = (await framer.getCodeFiles()).map((file) => ({
    content: file.content,
    exports: file.exports.map((e) => ({ name: e.name, type: e.type })),
    path: file.path,
  }));
  components = await readCanvas();
  project = await readProject(framer);
} finally {
  await framer.disconnect();
}

const pages = {};
for (const slug of Object.keys(manifest.pages)) {
  const file = path.join(DIR, `${slug}.mdx`);
  if (existsSync(file)) {
    pages[slug] = readFileSync(file, "utf8");
  }
}

/** Every component's React version, by its code file's path or canvas id. */
const makeReact = async () => {
  const { canvas, failed, modules } = await readModules(components ?? []);
  const slugs = new Map(
    Object.entries(manifest.canvas ?? {}).map(([slug, id]) => [id, slug])
  );
  for (const [id, component] of canvas) {
    component.slug = slugs.get(id);
  }
  const sources = [...canvas.values()].map(({ source }) => source);
  const compiled = new Map(
    Object.entries(modules).map(([url, source]) => [
      path.basename(url, ".js"),
      source,
    ])
  );
  const made = await convertAll({
    canvas,
    check: checkFiles,
    codeFiles: [...codeFiles, ...orphanFiles({ codeFiles, manifest, pages })],
    collections: project.collections.map((collection) =>
      withCompiledIds(collection, compiled.get(collection.id) ?? "")
    ),
    modules,
    pages: project.pages,
    textNames: project.textNames,
    tokens: withUsedColors(project.tokens, [
      ...sources,
      ...Object.values(modules),
    ]),
  });
  return { failed: new Map([...failed, ...made.failed]), react: made.made };
};
const { failed, react } = await makeReact();

const plan = planSync({ codeFiles, manifest, pages, react });

const canvasPages = {};
for (const slug of Object.keys(manifest.canvas ?? {})) {
  const file = path.join(DIR, `${slug}.mdx`);
  if (existsSync(file)) {
    canvasPages[slug] = readFileSync(file, "utf8");
  }
}
const canvasPlan = components
  ? planCanvas({
      components,
      manifest: plan.manifest,
      pages: canvasPages,
      react,
    })
  : {
      created: [],
      manifest: { canvas: {}, canvasSkip: {}, ...plan.manifest },
      missing: [],
      unconverted: [],
      updated: {},
    };
const finalManifest = canvasPlan.manifest;
const created = [...plan.created, ...canvasPlan.created];

for (const [slug, page] of Object.entries(plan.updated)) {
  writeFileSync(path.join(DIR, `${slug}.mdx`), page);
  console.log(`Updated framer/${slug}.`);
}

for (const [slug, page] of Object.entries(canvasPlan.updated)) {
  writeFileSync(path.join(DIR, `${slug}.mdx`), page);
  console.log(`Updated framer/${slug}.`);
}

for (const { from, slug, to } of plan.moved) {
  console.log(`framer/${slug} now follows ${from}, moved to ${to}.`);
}

if (created.length > 0) {
  for (const { content, path: filePath, slug } of created) {
    writeFileSync(path.join(DIR, `${slug}.mdx`), content);
    console.log(`Added framer/${slug} for ${filePath}.`);
  }
  const slugs = created.map((c) => c.slug);
  const configFile = path.join(SITE, "docs.json");
  const configText = readFileSync(configFile, "utf8");
  writeFileSync(
    configFile,
    withNavPagesText(configText, slugs) ??
      `${JSON.stringify(withNavPages(JSON.parse(configText), slugs), null, 2)}\n`
  );
  const overviewFile = path.join(DIR, "overview.mdx");
  writeFileSync(
    overviewFile,
    withOverviewRows(readFileSync(overviewFile, "utf8"), created)
  );
}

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

if (created.length > 0 || plan.moved.length > 0) {
  const pagesJson = Object.entries(finalManifest.pages)
    .map(([slug, paths]) => `    ${JSON.stringify(slug)}: [${quoted(paths)}]`)
    .join(",\n");
  const ignoreJson = finalManifest.ignore
    .map((pattern) => `    ${JSON.stringify(pattern)}`)
    .join(",\n");
  writeFileSync(
    MANIFEST,
    `{\n  "project": ${JSON.stringify(finalManifest.project)},\n  "ignore": [\n${ignoreJson}\n  ],\n  "pages": {\n${pagesJson}\n  },\n  "canvas": ${nested(finalManifest.canvas)},\n  "canvasSkip": ${nested(finalManifest.canvasSkip)}\n}\n`
  );
}

for (const { id, slug } of canvasPlan.missing) {
  console.warn(
    `The canvas component ${id} (framer/${slug}) is no longer in the Framer project; its page was left as it is.`
  );
}

for (const filePath of plan.missing) {
  console.warn(
    `${filePath} is no longer in the Framer project; its page was left as it is.`
  );
}

for (const source of [...plan.unconverted, ...canvasPlan.unconverted]) {
  const title = components?.find((component) => component.id === source)?.name;
  console.warn(
    `${title ?? source} has no React version: ${failed.get(source) ?? "Framer has no code for it"}.`
  );
}

if (
  Object.keys(plan.updated).length === 0 &&
  Object.keys(canvasPlan.updated).length === 0 &&
  created.length === 0 &&
  plan.moved.length === 0
) {
  console.log("The Framer pages already match the project.");
}
