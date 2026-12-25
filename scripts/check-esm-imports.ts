import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Every relative import under api/ and db/ must name a file extension.
 *
 * These directories are deployed as serverless functions and run as real ESM,
 * where an extensionless specifier is simply not resolvable. `vercel dev`
 * resolves them anyway, and so do `tsc --noEmit` and vitest — none of them load
 * modules the way the platform does. So the whole suite can pass while every
 * deployed endpoint answers FUNCTION_INVOCATION_FAILED.
 *
 * That is not hypothetical. `drizzle-kit pull` generates `from "./schema"`, it
 * shipped, and it took the models list, the boards, comments and version
 * endpoints down on a green build. This check is the thing that would have
 * caught it before the push.
 *
 * Browser app code is not checked: Next bundles it, where extensionless
 * imports are the convention throughout. But every file a function imports
 * runs as real ESM too, wherever it lives (config/, schemas/, services/), so
 * the check follows the imports out of api/ and db/ and holds each file it
 * reaches to the same rule. Leaving that out let config/siteSettings.ts lose
 * its `.js` specifiers and take every endpoint down on a green build.
 *
 * A `.js` specifier pointing at a `.ts` file on disk is correct and expected —
 * that is how TypeScript's NodeNext resolution is written.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");

/** Where deployed ESM runs, and so where the rule applies. */
const CHECKED = ["api", "db"];

const SOURCE = /\.(ts|tsx|mts|js|mjs)$/;
const SKIP_DIRS = new Set(["node_modules", "dist", ".vercel", "meta"]);

/**
 * A relative specifier, from `import`, `export … from`, or `await import()`.
 *
 * Only relative ones: a bare specifier is a package, resolved by node_modules
 * rather than by path, and needs no extension.
 */
const SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(\s*)["'](\.{1,2}\/[^"']*)["']|\bimport\s+["'](\.{1,2}\/[^"']*)["']/g;

/** A real module ending, not a dot in the name (falParams.generated). */
const HAS_EXTENSION = /\.(?:[cm]?[jt]sx?|json|css)$/i;
/** The tsconfig path alias: resolved by bundlers, never by Node. */
const ALIAS = /(?:\bfrom\s*|\bimport\s*\(\s*)["'](@\/[^"']*)["']/g;
const JS_EXTENSION = /\.(m?)js$/;

const filesUnder = (dir: string): string[] => {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) {
      continue;
    }
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      out.push(...filesUnder(path));
    } else if (SOURCE.test(entry)) {
      out.push(path);
    }
  }
  return out;
};

interface Offence {
  file: string;
  line: number;
  specifier: string;
}

/** The file on disk a relative specifier names, if there is one. */
const resolveImport = (from: string, specifier: string): string | null => {
  const base = join(dirname(from), specifier);
  const candidates = [
    base.replace(JS_EXTENSION, ".$1ts"),
    base.replace(JS_EXTENSION, ".tsx"),
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, "index.ts"),
  ];
  return (
    candidates.find((path) => existsSync(path) && statSync(path).isFile()) ??
    null
  );
};

const lineOf = (text: string, index: number | undefined) =>
  text.slice(0, index).split("\n").length;

/** One file's offences, and the files it imports, to be checked in turn. */
const scan = (file: string): { imports: string[]; offences: Offence[] } => {
  const text = readFileSync(file, "utf8");
  const offences: Offence[] = [];
  const imports: string[] = [];
  for (const match of text.matchAll(SPECIFIER)) {
    const specifier = match[1] ?? match[2];
    if (!specifier) {
      continue;
    }
    const target = resolveImport(file, specifier);
    if (target && SOURCE.test(target)) {
      imports.push(target);
    }
    if (!HAS_EXTENSION.test(specifier)) {
      offences.push({
        file: relative(ROOT, file),
        // The line the specifier sits on, for a message somebody can act on.
        line: lineOf(text, match.index),
        specifier,
      });
    }
  }
  for (const match of text.matchAll(ALIAS)) {
    offences.push({
      file: relative(ROOT, file),
      line: lineOf(text, match.index),
      specifier: match[1] ?? "@/",
    });
  }
  return { imports, offences };
};

const roots = CHECKED.flatMap((dir) => {
  try {
    return filesUnder(join(ROOT, dir));
  } catch {
    // A directory that does not exist is not a failure.
    return [];
  }
});

const offences: Offence[] = [];
const seen = new Set<string>(roots);
const queue = [...roots];
for (let file = queue.shift(); file; file = queue.shift()) {
  const result = scan(file);
  offences.push(...result.offences);
  for (const next of result.imports) {
    if (!seen.has(next)) {
      seen.add(next);
      queue.push(next);
    }
  }
}

if (offences.length > 0) {
  console.error(
    "\nRelative imports without a file extension. These resolve under `vercel dev` and fail in production:\n"
  );
  for (const o of offences) {
    const fix = o.specifier.startsWith("@/")
      ? "use a relative path"
      : "add .js";
    console.error(`  ${o.file}:${o.line}  ${o.specifier}  → ${fix}`);
  }
  console.error(
    "\nUse a .js specifier even when the file on disk is .ts — that is how NodeNext resolution is written.\n"
  );
  process.exit(1);
}

console.log(
  `Every relative import in the ${seen.size} files ${CHECKED.join("/ and ")}/ load names an extension.`
);
