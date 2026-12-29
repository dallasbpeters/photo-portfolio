"use strict";
/**
 * Renders every exported component in a folder of compiled files to HTML, in
 * a process of its own: `node render.cjs <folder> <report.json>`. The report
 * maps a file's name to what stopped it.
 */
const { readdirSync, writeFileSync } = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const { createElement } = require("react");
const { renderToString } = require("react-dom/server");

const [, , folder, report] = process.argv;
const resolve = Module._resolveFilename;
const nothing = path.join(__dirname, "nothing.cjs");

// A stylesheet has nothing to run, and the shaders draw only in a browser.
Module._resolveFilename = function resolveFilename(name, parent, ...rest) {
  if (/\.css$|^shaders\//.test(name)) {
    return nothing;
  }
  if (name.startsWith("./") && parent?.filename?.startsWith(folder)) {
    return path.join(folder, `${name.slice(2)}.cjs`);
  }
  return resolve.call(this, name, parent, ...rest);
};

/** An override isn't a component: it takes one, and gives it back changed. */
const isOverride = (made) =>
  /^with[A-Z]/.test(made.name) || /^[^(]*\(\s*Component\b/.test(String(made));

const errors = {};
for (const file of readdirSync(folder)) {
  try {
    const made = require(path.join(folder, file));
    for (const [name, Component] of Object.entries(made)) {
      const isComponent =
        typeof Component === "function" && /^([A-Z]|default$)/.test(name);
      if (isComponent && !isOverride(Component)) {
        renderToString(createElement(Component));
      }
    }
  } catch (error) {
    errors[file.replace(/\.cjs$/, ".tsx")] = String(error.message).split(
      "\n"
    )[0];
  }
}
writeFileSync(report, JSON.stringify(errors));
process.exit(0);
