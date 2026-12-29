/**
 * Proves the converted components work outside Framer before the docs take
 * them: every file must pass TypeScript's strict checks, and every component
 * must render to HTML on a plain React server. Works in a folder of its own
 * under node_modules, so the files find React and nothing is left behind.
 */
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import ts from "typescript";

const HOME = path.join(import.meta.dirname, "node_modules", ".check");
const TYPES = `declare module "*.css";
declare module "shaders/react";
`;

const OPTIONS = {
  esModuleInterop: true,
  jsx: ts.JsxEmit.ReactJSX,
  lib: ["lib.dom.d.ts", "lib.dom.iterable.d.ts", "lib.es2023.d.ts"],
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  noEmit: true,
  skipLibCheck: true,
  strict: true,
  target: ts.ScriptTarget.ES2022,
  types: ["react"],
};

/** The first type error in each file that has one, by the file's name. */
const typeErrors = (dir, files) => {
  const names = files.map(({ name }) => path.join(dir, name));
  const program = ts.createProgram(
    [...names, path.join(dir, "types.d.ts")],
    OPTIONS
  );
  const found = new Map();
  for (const { file, messageText, start } of ts.getPreEmitDiagnostics(
    program
  )) {
    const name = file && path.basename(file.fileName);
    if (name && !found.has(name)) {
      const { line } = file.getLineAndCharacterOfPosition(start);
      found.set(
        name,
        `line ${line + 1}: ${ts.flattenDiagnosticMessageText(messageText, " ")}`
      );
    }
  }
  return found;
};

/** What stopped each file's components from rendering, by the file's name. */
const renderErrors = (dir, files) => {
  const out = path.join(dir, "js");
  mkdirSync(out);
  for (const { name, src } of files) {
    const { outputText } = ts.transpileModule(src, {
      compilerOptions: {
        ...OPTIONS,
        module: ts.ModuleKind.CommonJS,
        noEmit: false,
      },
      fileName: name,
    });
    writeFileSync(path.join(out, name.replace(/\.tsx$/, ".cjs")), outputText);
  }
  const report = path.join(dir, "report.json");
  execFileSync(
    process.execPath,
    [path.join(import.meta.dirname, "render.cjs"), out, report],
    {
      stdio: ["ignore", "ignore", "inherit"],
      timeout: 120_000,
    }
  );
  return new Map(Object.entries(JSON.parse(readFileSync(report, "utf8"))));
};

/**
 * `files` are the `.tsx` files as `{ name, src }`, together, because they
 * import each other. Returns both kinds of problem, by file name.
 */
export const checkFiles = (files) => {
  mkdirSync(HOME, { recursive: true });
  const dir = mkdtempSync(path.join(HOME, "run-"));
  try {
    writeFileSync(path.join(dir, "types.d.ts"), TYPES);
    for (const { name, src } of files) {
      writeFileSync(path.join(dir, name), src);
    }
    return { render: renderErrors(dir, files), types: typeErrors(dir, files) };
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
};
