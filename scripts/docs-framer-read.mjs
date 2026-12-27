/**
 * Reads what the React versions of the Framer components are made from: the
 * project's color and text styles, its pages, its collections, and the
 * compiled module Framer builds for each canvas component. Everything comes
 * back as plain data in the shape scripts/framer-react takes. Nothing here
 * changes the Framer project.
 */

const MODULE = /https:\/\/framerusercontent\.com\/modules\/[\w./-]+/g;
const PARALLEL = 8;

/** Runs `work` on every entry, a few at a time. */
const eachOf = async (list, work) => {
  const queue = [...list];
  const run = async () => {
    for (let entry = queue.shift(); entry !== undefined; entry = queue.shift()) {
      await work(entry);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, run));
};

const fetchText = async (url) => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`${response.status} for ${url}`);
      }
      return await response.text();
    } catch (error) {
      if (attempt === 3) {
        throw error;
      }
      await new Promise((resolve) => {
        setTimeout(resolve, attempt * 1000);
      });
    }
  }
};

export const moduleName = (url) =>
  url
    .split("/")
    .at(-1)
    .replace(/\.js$/, "");

/** A collection field's value as plain data. */
const plainValue = (entry) => {
  const value = entry?.value ?? undefined;
  if (entry?.type === "image" && value) {
    return { alt: value.altText ?? "", src: value.url };
  }
  if (entry?.type === "file" && value) {
    return value.url;
  }
  if (entry?.type === "color" && value && typeof value === "object") {
    return value.light;
  }
  return value;
};

const readCollection = async (collection) => {
  const [fields, items] = await Promise.all([collection.getFields(), collection.getItems()]);
  return {
    fields: fields.map(({ id, name, type }) => ({ id, name, type })),
    id: collection.id,
    items: items
      .filter((item) => !item.draft)
      .map((item) => ({
        id: item.id,
        slug: item.slug,
        values: Object.fromEntries(fields.map(({ id }) => [id, plainValue(item.fieldData[id])])),
      })),
    name: collection.name,
  };
};

/** The styles, pages and collections, while the project is connected. */
export const readProject = async (framer) => {
  const [colors, texts, pages, collections] = await Promise.all([
    framer.getColorStyles(),
    framer.getTextStyles(),
    framer.getNodesWithType("WebPageNode"),
    framer.getCollections(),
  ]);
  return {
    collections: await Promise.all(collections.map(readCollection)),
    pages: Object.fromEntries(pages.map((page) => [page.id, page.path])),
    textNames: Object.fromEntries(texts.map((style) => [style.id, style.name])),
    tokens: colors.map(({ dark, id, light, name }) => ({ dark, id, light, name })),
  };
};

/**
 * The compiled module of each canvas component, by the component's id, and
 * the shared modules they import, by address: the text styles, mostly.
 */
export const readModules = async (components) => {
  const canvas = new Map();
  const failed = new Map();
  await eachOf(
    components.filter(({ insertURL }) => insertURL),
    async ({ id, insertURL, name }) => {
      try {
        const entry = await fetchText(insertURL);
        const [url] = entry.match(MODULE) ?? [];
        if (!url) {
          throw new Error("Framer's address for it leads to no module");
        }
        canvas.set(id, { name, source: await fetchText(url) });
      } catch (error) {
        failed.set(id, error.message);
      }
    }
  );
  const shared = new Set();
  for (const { source } of canvas.values()) {
    for (const [url] of source.matchAll(MODULE)) {
      if (url.endsWith(".js") && !canvas.has(moduleName(url))) {
        shared.add(url);
      }
    }
  }
  const modules = {};
  await eachOf(shared, async (url) => {
    try {
      modules[url] = await fetchText(url);
    } catch (error) {
      console.warn(`Couldn't read ${url}: ${error.message}`);
    }
  });
  return { canvas, failed, modules };
};
