/**
 * Turns the viaskai Framer project into plain React components: every canvas
 * component and every code file, with the styles they share. The nightly docs
 * sync calls `convertAll` and puts the files on each component's page.
 *
 * A component that can't be converted faithfully is never published as a
 * rough copy. It is left out, along with whatever is built from it, and the
 * result says why.
 */
import path from "node:path";
import { borderProps, convertCode } from "./code.mjs";
import { createProject } from "./project.mjs";
import { listProps } from "./props.mjs";
import { readTokens } from "./tokens.mjs";

const baseName = (filePath) =>
  path.basename(filePath).replace(/\.[jt]sx?$/, "");
const NPM = /^import [^;]*?from "([^."][^"]*)";/gm;
const NOCHECK = "// @ts-nocheck\n";
/** Tells a framework with server components that this one runs in a browser. */
const CLIENT = '"use client";\n\n';

const withClient = (src) =>
  src.startsWith(NOCHECK)
    ? `${NOCHECK}${CLIENT}${src.slice(NOCHECK.length)}`
    : `${CLIENT}${src}`;

/** The npm packages a file imports, React itself aside. */
const packagesOf = (src) =>
  [...src.matchAll(NPM)]
    .map(([, from]) => from.split("/")[0])
    .filter((name) => name !== "react");

/** Overrides take a component and give it back changed. */
const isOverride = (src, name) =>
  /^with[A-Z]/.test(name) ||
  new RegExp(
    `export (?:const|function) ${name}\\b[^(]*\\(\\s*\\(?\\s*Component\\b`
  ).test(src);

const isComponentName = (name) => /^[A-Z]/.test(name) && /[a-z]/.test(name);

const mainOf = ({ code, exports }) => {
  const names = exports.map(({ name }) => name);
  const overrides = names.filter((name) => isOverride(code, name));
  const main =
    exports.find(({ isDefault }) => isDefault) ??
    exports.find(
      ({ name }) => isComponentName(name) && !overrides.includes(name)
    );
  return {
    isDefault: Boolean(main?.isDefault),
    main: main?.name ?? names[0],
    overrides: main ? [] : overrides,
  };
};

const convertCodeFiles = async (codeFiles, tokens, failed) => {
  const sources = new Map();
  for (const { content, path: filePath } of codeFiles) {
    const name = baseName(filePath);
    if (sources.has(name)) {
      failed.set(filePath, `${name} is the name of two files`);
    } else {
      sources.set(name, { content, filePath });
    }
  }
  const code = new Map();
  for (const [file, { content, filePath }] of sources) {
    try {
      const made = await convertCode({
        bordersOf: (name) => borderProps(sources.get(name)?.content ?? ""),
        file,
        resolve: (name) => sources.has(name),
        source: content,
        tokens,
      });
      code.set(file, made);
    } catch (error) {
      failed.set(filePath, error.message);
    }
  }
  return { code, sources };
};

/** The viaskai site's own form service, which a copy mustn't send to. */
const FORM_ADDRESS = /https:\/\/formspree\.io\/f\/\w+/g;
const FORM_NOTE =
  "the address its form sends to; put your own form service's in `url`";

/** A canvas component's files and notes, with no form address in them. */
export const withoutFormAddress = ({ files, notes }) => {
  const next = files.map(({ name, src }) => ({
    name,
    src: src.replace(FORM_ADDRESS, ""),
  }));
  const hadOne = next.some(({ src }, index) => src !== files[index].src);
  return { files: next, notes: hadOne ? [...notes, FORM_NOTE] : notes };
};

/**
 * `codeFiles` are `{ content, path }`, `canvas` maps a component's id to
 * `{ name, slug, source }`, and the rest is what docs-framer-read.mjs reads.
 * `check` proves the files, as `checkFiles` in check.mjs does. Returns
 * `made`, from a component's id or a code file's path to its page's files,
 * and `failed`, from the same keys to the reason.
 */
export const convertAll = async ({ canvas, check, codeFiles, ...data }) => {
  const failed = new Map();
  const { code, sources } = await convertCodeFiles(
    codeFiles,
    readTokens(data.tokens),
    failed
  );
  const project = createProject({ ...data, canvas, code });
  /** Every converted component by its file's name. */
  const units = new Map();
  for (const made of code.values()) {
    units.set(made.file, {
      deps: made.deps,
      files: [{ name: `${made.file}.tsx`, src: withClient(made.code) }],
      key: sources.get(made.file).filePath,
      notes: [],
      ...mainOf(made),
    });
  }
  for (const id of canvas.keys()) {
    try {
      const made = await project.prepare(id);
      const { files, notes } = withoutFormAddress(made);
      units.set(made.file, {
        deps: made.deps.map(({ file }) => file),
        files: files.map(({ name, src }) => ({
          name,
          src: name.endsWith(".tsx") ? withClient(src) : src,
        })),
        isDefault: false,
        key: id,
        main: made.name,
        notes,
        overrides: [],
      });
    } catch (error) {
      failed.set(id, error.message);
    }
  }

  const drop = (file, reason) => {
    const unit = units.get(file);
    if (unit) {
      units.delete(file);
      failed.set(unit.key, reason);
    }
  };
  if (check) {
    const isCanvas = (unit) => canvas.has(unit.key);
    const { render, types } = check(
      [...units.values()].map(({ files }) => files[0])
    );
    for (const [name, problem] of types) {
      const file = baseName(name);
      const unit = units.get(file);
      const [main] = unit?.files ?? [];
      if (isCanvas(unit)) {
        drop(file, `its code doesn't pass the type check (${problem})`);
      } else if (!main.src.startsWith(NOCHECK)) {
        // The file was written without strict types; it runs all the same.
        main.src = `${NOCHECK}${main.src}`;
      }
    }
    for (const [name, problem] of render) {
      drop(baseName(name), `it doesn't render outside Framer (${problem})`);
    }
  }
  // Whatever is built from a component that failed can't be used either.
  for (let left = -1; left !== units.size; ) {
    left = units.size;
    for (const [file, { deps }] of units) {
      const missing = deps.find((name) => !units.has(name));
      if (missing) {
        drop(file, `it uses ${missing}, which couldn't be converted`);
      }
    }
  }

  const tokensFile = { name: "tokens.css", src: project.tokensCss() };
  const filesFor = (file) => {
    const wanted = new Set([file]);
    for (const name of wanted) {
      for (const inner of units.get(name).deps) {
        wanted.add(inner);
      }
    }
    const [own, ...rest] = wanted;
    const all = [own, ...rest.toSorted()].flatMap(
      (name) => units.get(name).files
    );
    const isStyled = all.some(({ src }) =>
      src.includes('import "./tokens.css"')
    );
    const first = units.get(own).files;
    return isStyled ? [...first, tokensFile, ...all.slice(first.length)] : all;
  };
  const made = new Map(
    [...units].map(([file, { isDefault, key, main, notes, overrides }]) => {
      const files = filesFor(file);
      return [
        key,
        {
          files,
          isDefault,
          name: main,
          notes,
          overrides,
          packages: [
            ...new Set(files.flatMap(({ src }) => packagesOf(src))),
          ].sort(),
          props: listProps(files[0].src, main),
        },
      ];
    })
  );
  return { failed, made };
};
