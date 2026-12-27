/**
 * Everything the converters need to know about the Framer project at once: its
 * colors, text styles, pages and collections, and which component is which.
 */

import { Unsupported } from "./ast.mjs";
import { convertCanvas } from "./canvas.mjs";
import { codeKinds } from "./code-props.mjs";
import { pascal, uniqueNames } from "./names.mjs";
import { nameTextStyles, readTextStyle, textStylesCss } from "./text.mjs";
import { readTokens, tokensCss, tokenVars } from "./tokens.mjs";

const baseName = (url) =>
  url.match(/([^/]+?)\.(?:js|tsx)(?:[?#@].*)?$/)?.[1] ?? "";

const isTextStyle = (source) =>
  /export const css=\[/.test(source) && !/addPropertyControls\(/.test(source);

const FONT = /cssFamilyName:"([^"]+)"[^}]*?source:"(\w+)"[^}]*?weight:"(\d+)"/g;

/** Where each font comes from: Google Fonts or Fontshare, with the weights in use. */
const fontUrls = (sources) => {
  const google = new Map([["Geist", new Set(["400", "500", "600", "700"])]]);
  const fontshare = new Map([
    ["Literata", new Set(["400", "500", "600", "700"])],
  ]);
  for (const source of sources) {
    for (const [, family, from, weight] of source.matchAll(FONT)) {
      const list = from === "fontshare" ? fontshare : google;
      if (from === "google" || from === "fontshare") {
        list.set(family, (list.get(family) ?? new Set()).add(weight));
      }
    }
  }
  google.set("Inter", new Set(["400", "500", "600", "700"]));
  const sorted = (families) =>
    [...families]
      .toSorted(([left], [right]) => left.localeCompare(right))
      .map(([family, weights]) => [family, [...weights].sort()]);
  const parts = sorted(google).map(
    ([family, weights]) =>
      `family=${family.replace(/ /g, "+")}:wght@${weights.join(";")}`
  );
  const shared = sorted(fontshare).map(
    ([family, weights]) => `f[]=${family.toLowerCase()}@${weights.join(",")}`
  );
  return [
    `https://fonts.googleapis.com/css2?${parts.join("&")}&display=swap`,
    `https://api.fontshare.com/v2/css?${shared.join("&")}&display=swap`,
  ];
};

const KINDS = { EventHandler: "event", RichText: "richtext" };

/** One export of a converted code file, seen the way a canvas one is. */
const codeComponent = (made, exported) => {
  const found = made?.exports.find((entry) =>
    exported === "default"
      ? entry.isDefault
      : entry.name === exported || `${entry.name}Framer` === exported
  );
  if (!found) {
    return null;
  }
  const kinds = codeKinds(made.props.get(found.name)?.controls);
  return {
    file: made.file,
    isDefault: found.isDefault,
    name: found.name,
    propFor: (name) =>
      kinds.has(name)
        ? { fallback: "", kind: KINDS[kinds.get(name)] ?? "plain", name }
        : null,
    titles: new Map(),
  };
};

/**
 * `data`: `tokens` and `textNames` (id to name), `pages` (id to path),
 * `collections`, `canvas` (id to `{ name, source }`), `modules` (url to source)
 * and `code` (file name to its converted file).
 */
export const createProject = (data) => {
  const tokens = readTokens(data.tokens);
  const styles = Object.entries(data.modules)
    .filter(([, source]) => isTextStyle(source))
    .map(([url, source]) =>
      readTextStyle(source, data.textNames[baseName(url)] ?? "")
    );
  const textStyles = nameTextStyles(
    styles.toSorted((left, right) =>
      left.framerClass.localeCompare(right.framerClass)
    )
  );
  const done = new Map();
  const failed = new Map();
  const waiting = new Set();
  const named = uniqueNames(data.code.keys());
  const names = new Map(
    [...data.canvas].map(([id, { name, slug }]) => [
      id,
      data.code.has(pascal(name))
        ? named(pascal(slug || `${name} component`))
        : named(pascal(name)),
    ])
  );

  const project = {
    async canvas(id) {
      if (!(done.has(id) || failed.has(id))) {
        if (waiting.has(id)) {
          throw new Unsupported("two components that use each other");
        }
        waiting.add(id);
        const { source } = data.canvas.get(id);
        try {
          done.set(
            id,
            await convertCanvas({ id, name: names.get(id), project, source })
          );
        } catch (error) {
          failed.set(id, error);
        }
        waiting.delete(id);
      }
      if (failed.has(id)) {
        throw failed.get(id);
      }
      return done.get(id);
    },
    /** An option field's choices, id to name, across every collection. */
    choices: new Map(
      data.collections.flatMap(({ fields }) =>
        fields.flatMap(({ cases }) => Object.entries(cases ?? {}))
      )
    ),
    collections: new Map(data.collections.map((entry) => [entry.id, entry])),
    component(url, exported) {
      const name = baseName(url);
      return done.get(name) ?? codeComponent(data.code.get(name), exported);
    },
    module: (url) => data.modules[url],
    override: (url, exported) =>
      codeComponent(data.code.get(baseName(url)), exported),
    pages: new Map(Object.entries(data.pages)),
    /** Converts the canvas components a component is made of, before itself. */
    async prepare(id) {
      const { source } = data.canvas.get(id);
      for (const [, url] of source.matchAll(
        /from\s*"(https:\/\/framerusercontent\.com\/modules\/[^"]+)"/g
      )) {
        const inner = baseName(url);
        if (data.canvas.has(inner) && !done.has(inner)) {
          try {
            await project.prepare(inner);
          } catch (error) {
            throw new Unsupported(
              `${pascal(data.canvas.get(inner).name)} inside it: ${error.message}`,
              { cause: error }
            );
          }
        }
      }
      return project.canvas(id);
    },
    readsLayers: (url) => Boolean(data.code.get(baseName(url))?.readsLayers),
    textStyles,
    tokens,
    tokensCss: () =>
      tokensCss({
        fontUrls: fontUrls([
          ...Object.values(data.modules),
          ...[...data.canvas.values()].map(({ source }) => source),
        ]),
        textCss: textStylesCss(textStyles, (value) => tokenVars(value, tokens)),
        tokens,
      }),
  };
  return project;
};
