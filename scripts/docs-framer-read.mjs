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
export const eachOf = async (list, work, parallel = PARALLEL) => {
  const queue = [...list];
  const run = async () => {
    for (
      let entry = queue.shift();
      entry !== undefined;
      entry = queue.shift()
    ) {
      await work(entry);
    }
  };
  await Promise.all(Array.from({ length: parallel }, run));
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

export const moduleName = (url) => url.split("/").at(-1).replace(/\.js$/, "");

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
  const [fields, items] = await Promise.all([
    collection.getFields(),
    collection.getItems(),
  ]);
  return {
    fields: fields.map(({ collectionId, id, name, type }) => ({
      collectionId,
      id,
      name,
      type,
    })),
    id: collection.id,
    items: items
      .filter((item) => !item.draft)
      .map((item) => ({
        id: item.nodeId,
        slug: item.slug,
        values: Object.fromEntries(
          fields.map(({ id }) => [id, plainValue(item.fieldData[id])])
        ),
      })),
    name: collection.name,
  };
};

/** Framer's API names a referenced item by its slug. Framer goes by its id. */
export const withOwnIds = (collections) => {
  const bySlug = new Map(
    collections.map(({ id, items }) => [
      id,
      new Map(items.map((item) => [item.slug, item.id])),
    ])
  );
  for (const { fields, items } of collections) {
    for (const { collectionId, id } of fields) {
      const own = bySlug.get(collectionId);
      if (own) {
        for (const { values } of items) {
          const value = values[id];
          values[id] = Array.isArray(value)
            ? value.map((slug) => own.get(slug) ?? slug)
            : (own.get(value) ?? value);
        }
      }
    }
  }
  return collections;
};

const FIELD = /([\w-]{9,24}):\{((?:[^{}]|\{[^{}]*\})*)\}/g;
const TITLE = /title:("(?:[^"\\]|\\.)*")/;
const OPTIONS =
  /options:(\[[^\]]*\]),optionTitles:(\[(?:"(?:[^"\\]|\\.)*",?)*\])/;

/** An option field's choices: Framer's compiled code goes by their ids. */
const casesOf = (body) => {
  const [, ids, titles] = body.match(OPTIONS) ?? [];
  if (!ids) {
    return;
  }
  const names = JSON.parse(titles);
  return Object.fromEntries(
    JSON.parse(ids).map((id, index) => [id, names[index] ?? id])
  );
};

/**
 * A synced collection's fields go by their source's ids in Framer's API, and
 * by Framer's own in the compiled code. Both list them in the same order, so
 * the first of two fields with one name is the first in both.
 */
export const withCompiledIds = (collection, source) => {
  const list = source.slice(source.lastIndexOf("export default"));
  const left = [...list.matchAll(FIELD)].flatMap(([, id, body]) => {
    const title = body.match(TITLE)?.[1];
    return title
      ? [
          {
            cases: casesOf(body),
            id,
            isSlug: body.includes("preventLocalization"),
            title: JSON.parse(title),
          },
        ]
      : [];
  });
  const ids = new Map();
  for (const { id, name } of collection.fields) {
    const found =
      left.find((entry) => entry.id === id) ??
      left.find((entry) => entry.title === name && !entry.isSlug);
    if (found) {
      left.splice(left.indexOf(found), 1);
      ids.set(id, found);
    }
  }
  const renamed = (id) => ids.get(id)?.id ?? id;
  // The API gives an option's name. Framer filters and sorts by its id.
  const optionId = (id, value) =>
    Object.entries(ids.get(id)?.cases ?? {}).find(
      ([, name]) => name === value
    )?.[0] ?? value;
  return {
    ...collection,
    fields: collection.fields.map((field) => ({
      ...field,
      cases: ids.get(field.id)?.cases,
      id: renamed(field.id),
    })),
    items: collection.items.map((item) => ({
      ...item,
      values: Object.fromEntries(
        Object.entries(item.values).map(([id, value]) => [
          renamed(id),
          optionId(id, value),
        ])
      ),
    })),
  };
};

const COLOR =
  /var\(--token-([\da-f-]{36}), (rgba?\([^)]*\))\)\s*\/\*\s*(\{"name":"[^"]*"\})/g;

/**
 * A color style the API leaves out can still be in use. Framer's compiled
 * code has its name and color.
 */
export const withUsedColors = (tokens, sources) => {
  const known = new Map(tokens.map((token) => [token.id, token]));
  for (const source of sources) {
    for (const [, id, light, label] of source.matchAll(COLOR)) {
      if (!known.has(id)) {
        known.set(id, { id, light, name: JSON.parse(label).name });
      }
    }
  }
  return [...known.values()];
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
    collections: withOwnIds(await Promise.all(collections.map(readCollection))),
    pages: Object.fromEntries(pages.map((page) => [page.id, page.path])),
    textNames: Object.fromEntries(texts.map((style) => [style.id, style.name])),
    tokens: colors.map(({ dark, id, light, name }) => ({
      dark,
      id,
      light,
      name,
    })),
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
