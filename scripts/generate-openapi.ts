/**
 * Builds `openapi.json` from the filesystem plus the schema registry.
 *
 * The route list comes from `api/` rather than a hand-kept document, because a
 * hand-kept list of 57 endpoints is a list that is wrong within a week. Vercel
 * routes by filename, so the filenames *are* the paths:
 *
 *   api/photos/index.ts        ->  /api/photos
 *   api/photos/[id].ts         ->  /api/photos/{id}
 *   api/photos/[id]/reset.ts   ->  /api/photos/{id}/reset
 *
 * Methods are read from each handler's own `req.method` checks. Nothing is
 * imported: several modules call `bootstrapEnv()` or open a database
 * connection at module scope, and generating a document should not need a
 * database. Static reading is enough for the shape of the API.
 *
 * `schemas/routes.ts` then supplies what a filename cannot: request and
 * response bodies, and which endpoints need a token. An endpoint with no entry
 * there is still published — marked as undescribed — so the document covers
 * everything and its gaps are visible rather than implied.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { stringify } from "yaml";
import { z } from "zod";
import { BOARD_SCHEMAS } from "../schemas/boards";
import { COLLECTION_SCHEMAS } from "../schemas/collections";
import { ErrorResponse, NAMED_SCHEMAS } from "../schemas/domain";
import { INTEGRATION_SCHEMAS } from "../schemas/integrations";
import { OPERATIONS, type Operation } from "../schemas/routes";
import { COLLECTION_OPERATIONS } from "../schemas/routes.collections";
import { INTEGRATION_OPERATIONS } from "../schemas/routes.integrations";

const ALL_OPERATIONS: Record<string, Operation> = {
  ...OPERATIONS,
  ...INTEGRATION_OPERATIONS,
  ...COLLECTION_OPERATIONS,
};

const ROOT = path.resolve(import.meta.dirname, "..");
const API_DIR = path.join(ROOT, "api");
// Both forms, from one build. YAML is what most editors and API clients want
// pasted in and what reads best in review; JSON is what tooling parses without
// a dependency. Neither is written by hand, so they cannot disagree.
const OUT_JSON = path.join(ROOT, "openapi.json");
const OUT_YAML = path.join(ROOT, "openapi.yaml");
// A copy under `public/`, so the deployed site serves the document itself,
// and Bruno's sync can fetch it from the dev server.
const OUT_DOCS = path.join(ROOT, "public", "openapi.json");
// A copy beside the Mintlify site, which reads it from the repo. The repo is
// private, so a raw.githubusercontent.com link to the root copy is a 404.
const OUT_MINTLIFY = path.join(ROOT, "docs", "site", "openapi.json");

const METHODS = ["get", "post", "put", "patch", "delete"] as const;
type Method = (typeof METHODS)[number];

const TS_SUFFIX = /\.ts$/;
const INDEX_SUFFIX = /\/index$/;
// Tests sit beside some handlers; they are not routes.
const TEST_FILE = /\.test\.ts$/;

const walk = (dir: string): string[] => {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // `_lib` is shared code, not routes.
      if (!entry.name.startsWith("_")) {
        out.push(...walk(full));
      }
    } else if (
      entry.name.endsWith(".ts") &&
      !entry.name.startsWith("_") &&
      !TEST_FILE.test(entry.name)
    ) {
      out.push(full);
    }
  }
  return out;
};

/** `api/photos/[id]/reset.ts` -> `/api/photos/{id}/reset` */
const routePath = (file: string): string => {
  const rel = path
    .relative(ROOT, file)
    .replace(TS_SUFFIX, "")
    .replace(INDEX_SUFFIX, "");
  return `/${rel.replace(/\[([^\]]+)\]/g, "{$1}")}`;
};

/**
 * The methods a handler answers.
 *
 * Read from its `req.method === "X"` comparisons and any `Allow` header it
 * sets. A handler that checks nothing responds to everything, which is
 * reported as GET rather than guessed at.
 */
const methodsOf = (source: string): Method[] => {
  const found = new Set<Method>();
  for (const m of source.matchAll(/req\.method\s*===\s*"([A-Z]+)"/g)) {
    const method = m[1]?.toLowerCase() as Method;
    if (METHODS.includes(method)) {
      found.add(method);
    }
  }
  for (const m of source.matchAll(/"Allow",\s*"([^"]+)"/g)) {
    for (const raw of (m[1] ?? "").split(",")) {
      const method = raw.trim().toLowerCase() as Method;
      if (METHODS.includes(method)) {
        found.add(method);
      }
    }
  }
  return found.size > 0 ? [...found] : ["get"];
};

/**
 * Named shapes become components once and are referenced everywhere after.
 *
 * zod can invent names for anything it sees reused, but it invents `__schema0`,
 * which describes nothing. Listing the names explicitly in NAMED_SCHEMAS keeps
 * the document readable, and anything unlisted is inlined at its use site,
 * which is right for a one-off request body.
 */
const ALL_NAMED = {
  ...NAMED_SCHEMAS,
  ...BOARD_SCHEMAS,
  ...INTEGRATION_SCHEMAS,
  ...COLLECTION_SCHEMAS,
} as Record<string, z.ZodType>;

const byName = new Map<z.ZodType, string>(
  Object.entries(ALL_NAMED).map(([name, schema]) => [schema as z.ZodType, name])
);

const components: Record<string, unknown> = {};

/**
 * One zod schema as JSON Schema, with anything it nests hoisted.
 *
 * zod emits a `$ref` into `$defs` for every nested schema carrying an id, so
 * dropping `$defs` — as this did at first — leaves the refs dangling and the
 * document fails validation. Pointing `uri` at the components section and
 * merging the defs there keeps them resolvable, and named shapes end up
 * defined once however many places nest them.
 */
const plain = (schema: z.ZodType): Record<string, unknown> => {
  const json = z.toJSONSchema(schema, { io: "output" }) as Record<
    string,
    unknown
  >;

  const defs = json.$defs as Record<string, unknown> | undefined;
  json.$defs = undefined;
  json.$schema = undefined;

  // zod points its refs at `#/$defs/...`; OpenAPI keeps shared schemas under
  // `#/components/schemas/...`. Rewriting the whole subtree is simpler than
  // walking it, and the two namespaces use the same names.
  const retarget = <T>(value: T): T =>
    JSON.parse(
      JSON.stringify(value).replaceAll("#/$defs/", "#/components/schemas/")
    ) as T;

  if (defs) {
    for (const [name, def] of Object.entries(defs)) {
      components[name] ??= retarget(def);
    }
  }
  return retarget(json) as Record<string, unknown>;
};

for (const [name, schema] of Object.entries(ALL_NAMED)) {
  const json = plain(schema as z.ZodType);
  // A schema with a meta id comes back as a pointer to its own definition,
  // which `plain` has already put in place. Storing the pointer over it made
  // every named shape a reference to itself, and the document unreadable.
  if (json.$ref !== `#/components/schemas/${name}`) {
    components[name] = json;
  }
}

const toSchema = (schema: z.ZodType): unknown => {
  const name = byName.get(schema);
  if (name) {
    return { $ref: `#/components/schemas/${name}` };
  }
  // An array of a named shape is common enough to be worth referencing too.
  const def = (
    schema as { _zod?: { def?: { type?: string; element?: unknown } } }
  )._zod?.def;
  if (def?.type === "array") {
    const inner = byName.get(def.element as z.ZodType);
    if (inner) {
      return {
        items: { $ref: `#/components/schemas/${inner}` },
        type: "array",
      };
    }
  }
  return plain(schema);
};

const jsonBody = (schema: z.ZodType) => ({
  content: { "application/json": { schema: toSchema(schema) } },
});

const tagOf = (p: string): string => p.split("/")[2] ?? "misc";

/** One query parameter per key of the operation's query object. */
const queryParams = (query: Operation["query"]) =>
  Object.entries(query?.shape ?? {}).map(([name, field]) => {
    const { description, ...schema } = plain(field as z.ZodType);
    return {
      description,
      in: "query",
      name,
      required: !(field as z.ZodType).safeParse(undefined).success,
      schema,
    };
  });

/** Who may call it: no one in particular, a bearer token, or either key. */
const securityOf = (spec: Operation | undefined) => {
  if (!spec?.auth) {
    return [];
  }
  return spec.imagesKey
    ? [{ bearerAuth: [] }, { imagesKeyHeader: [] }, { imagesKeyQuery: [] }]
    : [{ bearerAuth: [] }];
};

const success = (spec: Operation | undefined) => {
  if (spec?.status === 204) {
    return { "204": { description: "Done. No body." } };
  }
  return {
    [String(spec?.status ?? 200)]: spec?.response
      ? { description: "Success", ...jsonBody(spec.response) }
      : { description: "Success" },
  };
};

const operation = (method: Method, p: string, spec: Operation | undefined) => {
  const params = [
    ...[...p.matchAll(/\{([^}]+)\}/g)].map((m) => ({
      in: "path",
      name: m[1],
      required: true,
      schema: { type: "string" },
    })),
    ...queryParams(spec?.query),
  ];

  const responses: Record<string, unknown> = {
    "4XX": { description: "Request rejected", ...jsonBody(ErrorResponse) },
    "5XX": { description: "Server error", ...jsonBody(ErrorResponse) },
    ...success(spec),
  };
  if (spec?.auth) {
    responses["401"] = {
      description: "Missing or invalid token",
      ...jsonBody(ErrorResponse),
    };
  }

  return {
    description:
      spec?.description ??
      (spec
        ? undefined
        : "Not yet described in schemas/routes.ts — path and method were read from the handler."),
    operationId: `${method}${p.replace(/[/{}]/g, "_")}`,
    parameters: params.length > 0 ? params : undefined,
    requestBody: spec?.body
      ? { required: true, ...jsonBody(spec.body) }
      : undefined,
    responses,
    // An empty array is not the same as omitting this: it states the
    // endpoint is deliberately public, which is what most of these are.
    security: securityOf(spec),
    summary: spec?.summary ?? `${method.toUpperCase()} ${p}`,
    tags: [tagOf(p)],
    "x-undocumented": spec ? undefined : true,
  };
};

const paths: Record<string, Record<string, unknown>> = {};
let described = 0;
let total = 0;

// Code-unit order, matching the default `Array#sort` this replaces.
const byCodeUnit = (a: string, b: string) => {
  if (a < b) {
    return -1;
  }
  return a > b ? 1 : 0;
};

for (const file of walk(API_DIR).sort(byCodeUnit)) {
  const p = routePath(file);
  const source = readFileSync(file, "utf8");
  paths[p] ??= {};
  for (const method of methodsOf(source)) {
    const spec = ALL_OPERATIONS[`${method.toUpperCase()} ${p}`];
    total += 1;
    if (spec) {
      described += 1;
    }
    paths[p][method] = operation(method, p, spec);
  }
}

const document = {
  components: {
    schemas: components,
    securitySchemes: {
      bearerAuth: {
        bearerFormat: "JWT",
        description:
          "The token from POST /api/auth/login (or Google sign-in), valid 7 days. Most endpoints need an admin account; a client (member) token opens only their own portal and shared boards.",
        scheme: "bearer",
        type: "http",
      },
      imagesKeyHeader: {
        description:
          "The images API key (IMAGES_API_KEY), for other sites and apps reading GET /api/collections?images=…",
        in: "header",
        name: "x-images-key",
        type: "apiKey",
      },
      imagesKeyQuery: {
        description:
          "The same images key as a query parameter, for a tool that cannot send headers.",
        in: "query",
        name: "key",
        type: "apiKey",
      },
    },
  },
  info: {
    description:
      "Generated from the handlers in `api/` and the schemas in `schemas/`. Do not edit by hand — run `pnpm openapi`.",
    title: "Photo portfolio API",
    version: "1.0.0",
  },
  openapi: "3.1.0",
  paths,
  servers: [
    { description: "Local", url: "http://localhost:3000" },
    { description: "Production", url: "https://app.dallaspeters.com" },
  ],
};

writeFileSync(OUT_JSON, `${JSON.stringify(document, null, 2)}\n`);
mkdirSync(path.dirname(OUT_DOCS), { recursive: true });
writeFileSync(OUT_DOCS, `${JSON.stringify(document, null, 2)}\n`);
writeFileSync(OUT_MINTLIFY, `${JSON.stringify(document, null, 2)}\n`);
writeFileSync(
  OUT_YAML,
  stringify(document, { aliasDuplicateObjects: false, lineWidth: 0 })
);
process.stdout.write(
  `openapi.json + openapi.yaml — ${Object.keys(paths).length} paths, ${total} operations, ${described} with described bodies (${total - described} to go).\n`
);
