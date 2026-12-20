import type { VercelRequest } from "@vercel/node";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import {
  type ClientRecipes,
  clientFieldsOf,
  clientProblemOf,
  DEFAULT_MONTHLY_LIMIT,
  type FieldSetting,
  fieldSettingsOf,
  MAX_CLIENT_WORDS,
  MAX_MONTHLY_LIMIT,
  type RecipeClient,
  type RecipeSetup,
  recipeFieldsOf,
} from "../../config/clientRecipes.js";
import { brandMembers } from "../../db/clientBrandsSchema.js";
import {
  clientRecipes,
  collectionMembers,
  recipeMembers,
  recipeRuns,
  recipeUsage,
} from "../../db/clientRecipesSchema.js";
import { inviteClient } from "./clientAuth.js";
import { addClientFile, isClientUpload } from "./clientFiles.js";
import type { Answer } from "./clientPortal.js";
import {
  type Db,
  loadVersions,
  picturesOf,
  savedUrls,
  settingsOf,
  setupFor,
  thisMonth,
  toClientRun,
  UUID,
  usedThisMonth,
} from "./clientRecipeStore.js";
import { getSql } from "./db.js";
import { parsePublicHttpUrl } from "./httpUrl.js";
import { getDb, schema } from "./orm.js";
import { parseJsonBody } from "./parseBody.js";

/**
 * Recipes a client may run (config/clientRecipes.ts): the admin's setup and
 * sharing, and what a client sees, starts and keeps. One step of a run is in
 * clientRecipeRun.ts.
 *
 *   admin   /api/recipes/<id>?part=clients   GET, PATCH { fields, limit },
 *           POST { email }, DELETE ?userId=
 *   client  /api/collections?portal=recipes and POST portal.recipe* actions
 *           (clientPortal.ts)
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** How many past runs a client sees, over all their recipes. */
const RUNS_SHOWN = 40;

const refuse = (status: number, error: string): Answer => ({
  body: { error },
  status,
});

/** Drizzle wraps the driver's error, so the code is one level down. */
const isMissingTable = (err: unknown): boolean => {
  const { cause, code } = (err ?? {}) as {
    cause?: { code?: string };
    code?: string;
  };
  return code === "42P01" || cause?.code === "42P01";
};

// --- The admin's side -------------------------------------------------------

const clientsOf = async (db: Db, recipeId: string): Promise<RecipeClient[]> => {
  const rows = await db
    .select({
      email: schema.users.email,
      used: recipeUsage.used,
      userId: schema.users.id,
    })
    .from(recipeMembers)
    .innerJoin(schema.users, eq(schema.users.id, recipeMembers.userId))
    .leftJoin(
      recipeUsage,
      and(
        eq(recipeUsage.recipeId, recipeMembers.recipeId),
        eq(recipeUsage.userId, recipeMembers.userId),
        eq(recipeUsage.month, thisMonth)
      )
    )
    .where(eq(recipeMembers.recipeId, recipeId))
    .orderBy(asc(schema.users.email));
  return rows.map((row) => ({ ...row, used: row.used ?? 0 }));
};

/** The recipe's current version, which is the one a setup is saved against. */
const currentVersion = async (db: Db, recipeId: string) => {
  const [recipe] = await db
    .select({ versionId: schema.recipes.currentVersionId })
    .from(schema.recipes)
    .where(eq(schema.recipes.id, recipeId))
    .limit(1);
  const id = recipe?.versionId;
  if (!id) {
    return null;
  }
  const content = (await loadVersions(db, [id])).get(id);
  return content ? { content, id } : null;
};

type Current = NonNullable<Awaited<ReturnType<typeof currentVersion>>>;

const setupOf = async (
  db: Db,
  recipeId: string,
  { content }: Current
): Promise<RecipeSetup> => {
  const [[saved], clients, [failed]] = await Promise.all([
    db
      .select()
      .from(clientRecipes)
      .where(eq(clientRecipes.recipeId, recipeId))
      .limit(1),
    clientsOf(db, recipeId),
    db
      .select({ detail: recipeRuns.errorDetail })
      .from(recipeRuns)
      .where(
        and(
          eq(recipeRuns.recipeId, recipeId),
          isNotNull(recipeRuns.errorDetail)
        )
      )
      .orderBy(desc(recipeRuns.createdAt))
      .limit(1),
  ]);
  return {
    clients,
    fields: fieldSettingsOf(
      recipeFieldsOf(content.graph, content.declaredInputs),
      saved?.fields
    ),
    lastError: failed?.detail ?? null,
    limit: saved?.monthlyLimit ?? DEFAULT_MONTHLY_LIMIT,
    problem: clientProblemOf(content.graph, content.declaredInputs),
    ready: Boolean(saved),
  };
};

/** Why these settings cannot be saved, or null. */
const settingsProblem = (fields: readonly FieldSetting[]): string | null => {
  for (const field of fields) {
    const isFixedPicture = field.mode === "fixed" && field.kind === "picture";
    if (isFixedPicture && !parsePublicHttpUrl(field.value)) {
      return `Pick the picture to use for "${field.label}".`;
    }
  }
  return null;
};

const saveSetup = async (
  db: Db,
  recipeId: string,
  current: Current,
  body: Record<string, unknown>
): Promise<Answer> => {
  const { content } = current;
  const problem = clientProblemOf(content.graph, content.declaredInputs);
  if (problem) {
    return refuse(422, problem);
  }
  const limit = Math.trunc(Number(body.limit));
  if (!(limit >= 0 && limit <= MAX_MONTHLY_LIMIT)) {
    return refuse(400, `The limit is a number up to ${MAX_MONTHLY_LIMIT}.`);
  }
  // Read against the recipe's own fields: a key it does not have is dropped.
  const fields = fieldSettingsOf(
    recipeFieldsOf(content.graph, content.declaredInputs),
    body.fields
  );
  const wrong = settingsProblem(fields);
  if (wrong) {
    return refuse(422, wrong);
  }
  const values = { fields, monthlyLimit: limit, recipeVersionId: current.id };
  await db
    .insert(clientRecipes)
    .values({ ...values, recipeId })
    .onConflictDoUpdate({
      set: { ...values, updatedAt: sql`now()` },
      target: clientRecipes.recipeId,
    });
  return { body: await setupOf(db, recipeId, current), status: 200 };
};

const shareRecipe = async (
  db: Db,
  recipeId: string,
  body: Record<string, unknown>,
  origin: string
): Promise<Answer> => {
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!EMAIL.test(email)) {
    return refuse(400, "Enter an email address");
  }
  const [setup] = await db
    .select({ id: clientRecipes.recipeId })
    .from(clientRecipes)
    .where(eq(clientRecipes.recipeId, recipeId));
  if (!setup) {
    return refuse(409, "Save the setup first, then share it.");
  }
  // A new address becomes a member with no password; an existing one keeps
  // its role, so sharing never promotes or demotes anyone.
  const [user] = await db
    .insert(schema.users)
    .values({ email, role: "member" })
    .onConflictDoUpdate({ set: { email }, target: schema.users.email })
    .returning({ id: schema.users.id, role: schema.users.role });
  if (!user) {
    return refuse(500, "Could not add that person");
  }
  if (user.role === "admin") {
    return refuse(400, "That's an admin: they run recipes on a board.");
  }
  const added = await db
    .insert(recipeMembers)
    .values({ recipeId, userId: user.id })
    .onConflictDoNothing()
    .returning({ userId: recipeMembers.userId });
  const emailed =
    added.length > 0
      ? await inviteClient(origin, email, { recipeId })
      : undefined;
  return {
    body: {
      clients: await clientsOf(db, recipeId),
      ...(emailed ? { emailed } : {}),
    },
    status: 200,
  };
};

const unshareRecipe = async (
  db: Db,
  recipeId: string,
  userId: unknown
): Promise<Answer> => {
  if (typeof userId !== "string" || !UUID.test(userId)) {
    return refuse(400, "Who should lose access?");
  }
  await db
    .delete(recipeMembers)
    .where(
      and(
        eq(recipeMembers.recipeId, recipeId),
        eq(recipeMembers.userId, userId)
      )
    );
  return { body: { clients: await clientsOf(db, recipeId) }, status: 200 };
};

/** The admin's requests for one recipe's clients. */
export const recipeClientsRequest = async (
  recipeId: string,
  req: VercelRequest,
  origin: string
): Promise<Answer> => {
  if (!UUID.test(recipeId)) {
    return refuse(404, "Not found");
  }
  const db = getDb();
  try {
    if (req.method === "POST") {
      return await shareRecipe(db, recipeId, parseJsonBody(req.body), origin);
    }
    if (req.method === "DELETE") {
      return await unshareRecipe(db, recipeId, req.query.userId);
    }
    const current = await currentVersion(db, recipeId);
    if (!current) {
      return refuse(404, "Not found");
    }
    if (req.method === "GET") {
      return { body: await setupOf(db, recipeId, current), status: 200 };
    }
    if (req.method === "PATCH") {
      return await saveSetup(db, recipeId, current, parseJsonBody(req.body));
    }
    return refuse(405, "Method not allowed");
  } catch (err) {
    if (isMissingTable(err)) {
      return refuse(503, "Client recipes need this site's database migrated");
    }
    throw err;
  }
};

// --- The client's side ------------------------------------------------------

/** Collections this client may add to: the first made comes first. */
const librariesOf = async (db: Db, userId: string) =>
  await db
    .select({ id: schema.collections.id, name: schema.collections.name })
    .from(collectionMembers)
    .innerJoin(
      schema.collections,
      eq(schema.collections.id, collectionMembers.collectionId)
    )
    .where(
      and(
        eq(collectionMembers.userId, userId),
        eq(collectionMembers.canUpload, true)
      )
    )
    .orderBy(asc(collectionMembers.createdAt));

/** Everything this client may run, with what they have made. */
export const listClientRecipes = async (
  userId: string
): Promise<ClientRecipes> => {
  const db = getDb();
  try {
    const shared = await db
      .select({
        id: schema.recipes.id,
        name: schema.recipes.name,
        setup: clientRecipes,
      })
      .from(recipeMembers)
      .innerJoin(
        clientRecipes,
        eq(clientRecipes.recipeId, recipeMembers.recipeId)
      )
      .innerJoin(schema.recipes, eq(schema.recipes.id, recipeMembers.recipeId))
      .where(eq(recipeMembers.userId, userId))
      .orderBy(asc(schema.recipes.name));
    if (shared.length === 0) {
      return { libraries: [], recipes: [] };
    }
    const [used, libraries, runs] = await Promise.all([
      usedThisMonth(db, userId),
      librariesOf(db, userId),
      db
        .select()
        .from(recipeRuns)
        .where(eq(recipeRuns.userId, userId))
        .orderBy(desc(recipeRuns.createdAt))
        .limit(RUNS_SHOWN),
    ]);
    const versions = await loadVersions(
      db,
      runs.map((run) => run.recipeVersionId)
    );
    const saved = await savedUrls(
      db,
      userId,
      runs.flatMap((run) =>
        picturesOf(run, versions.get(run.recipeVersionId)).map((p) => p.url)
      )
    );
    return {
      libraries,
      recipes: shared.map(({ id, name, setup }) => ({
        fields: clientFieldsOf(settingsOf(setup.fields)),
        id,
        left: Math.max(0, setup.monthlyLimit - (used.get(id) ?? 0)),
        limit: setup.monthlyLimit,
        name,
        runs: runs
          .filter((run) => run.recipeId === id)
          .map((run) =>
            toClientRun(run, versions.get(run.recipeVersionId), saved)
          ),
      })),
    };
  } catch (err) {
    if (isMissingTable(err)) {
      return { libraries: [], recipes: [] };
    }
    throw err;
  }
};

/**
 * The admin's preview of one brand: every recipe shared with a client who can
 * open it (a member of the brand, or of the brand it is a sub-brand of). Each
 * is shown as a client first sees it: a full month, nothing made yet.
 */
export const listBrandRecipes = async (
  kitId: string
): Promise<ClientRecipes> => {
  const empty: ClientRecipes = { libraries: [], recipes: [] };
  if (!UUID.test(kitId)) {
    return empty;
  }
  const db = getDb();
  try {
    const [kit] = await db
      .select({ parentId: schema.brandKits.parentId })
      .from(schema.brandKits)
      .where(eq(schema.brandKits.id, kitId));
    if (!kit) {
      return empty;
    }
    const kits = kit.parentId ? [kitId, kit.parentId] : [kitId];
    const shared = await db
      .selectDistinct({
        id: schema.recipes.id,
        name: schema.recipes.name,
        setup: clientRecipes,
      })
      .from(brandMembers)
      .innerJoin(recipeMembers, eq(recipeMembers.userId, brandMembers.userId))
      .innerJoin(
        clientRecipes,
        eq(clientRecipes.recipeId, recipeMembers.recipeId)
      )
      .innerJoin(schema.recipes, eq(schema.recipes.id, recipeMembers.recipeId))
      .where(inArray(brandMembers.kitId, kits))
      .orderBy(asc(schema.recipes.name));
    return {
      libraries: [],
      recipes: shared.map(({ id, name, setup }) => ({
        fields: clientFieldsOf(settingsOf(setup.fields)),
        id,
        left: setup.monthlyLimit,
        limit: setup.monthlyLimit,
        name,
        runs: [],
      })),
    };
  } catch (err) {
    if (isMissingTable(err)) {
      return empty;
    }
    throw err;
  }
};

/** What the client gave, checked against the fields that are theirs. */
const readInputs = (
  settings: readonly FieldSetting[],
  raw: unknown
): { error: string } | { inputs: Record<string, string> } => {
  const given = (raw ?? {}) as Record<string, unknown>;
  const inputs: Record<string, string> = {};
  for (const field of clientFieldsOf(settings)) {
    const value = given[field.key];
    const text = typeof value === "string" ? value.trim() : "";
    if (!text) {
      if (field.required) {
        return { error: `Fill in "${field.label}" first.` };
      }
      continue;
    }
    if (field.kind === "picture" && !isClientUpload(text)) {
      return { error: "Upload the picture here first." };
    }
    if (field.kind === "words" && text.length > MAX_CLIENT_WORDS) {
      return { error: `Use at most ${MAX_CLIENT_WORDS} letters.` };
    }
    inputs[field.key] = text;
  }
  return { inputs };
};

/** Starts a run. Nothing is made or paid for until its first step. */
export const startRun = async (
  userId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const db = getDb();
  const recipeId = typeof body.recipeId === "string" ? body.recipeId : "";
  const setup = UUID.test(recipeId)
    ? await setupFor(db, userId, recipeId)
    : null;
  if (!setup) {
    return refuse(403, "That recipe isn't shared with you");
  }
  const settings = settingsOf(setup.fields);
  const read = readInputs(settings, body.inputs);
  if ("error" in read) {
    return refuse(422, read.error);
  }
  const used = (await usedThisMonth(db, userId)).get(recipeId) ?? 0;
  if (used >= setup.monthlyLimit) {
    return refuse(429, "You have made all your pictures for this month.");
  }
  const [run] = await db
    .insert(recipeRuns)
    .values({
      fields: settings,
      inputs: read.inputs,
      recipeId,
      recipeVersionId: setup.recipeVersionId,
      userId,
    })
    .returning();
  if (!run) {
    return refuse(500, "Could not start");
  }
  const versions = await loadVersions(db, [run.recipeVersionId]);
  return {
    body: {
      run: toClientRun(run, versions.get(run.recipeVersionId), new Set()),
    },
    status: 201,
  };
};

/** The collection to save into: the one asked for, the first, or a new one. */
const libraryFor = async (
  db: Db,
  user: { email: string; userId: string },
  asked: unknown
): Promise<{ id: string; name: string } | null> => {
  const libraries = await librariesOf(db, user.userId);
  if (typeof asked === "string" && asked) {
    return libraries.find((library) => library.id === asked) ?? null;
  }
  if (libraries[0]) {
    return libraries[0];
  }
  const [made] = await db
    .insert(schema.collections)
    .values({ name: `Pictures by ${user.email}` })
    .returning({ id: schema.collections.id, name: schema.collections.name });
  if (!made) {
    return null;
  }
  await db
    .insert(collectionMembers)
    .values({ canUpload: true, collectionId: made.id, userId: user.userId });
  return made;
};

/** Keeps one picture of the client's own run in their collection. */
export const saveRunPicture = async (
  user: { email: string; userId: string },
  body: Record<string, unknown>
): Promise<Answer> => {
  const db = getDb();
  const runId = typeof body.runId === "string" ? body.runId : "";
  const [run] = UUID.test(runId)
    ? await db
        .select()
        .from(recipeRuns)
        .where(
          and(eq(recipeRuns.id, runId), eq(recipeRuns.userId, user.userId))
        )
        .limit(1)
    : [];
  const versions = await loadVersions(db, run ? [run.recipeVersionId] : []);
  // Only a picture this run really made: never an address from the browser.
  const picture = run
    ? picturesOf(run, versions.get(run.recipeVersionId)).find(
        (made) => made.url === body.url
      )
    : undefined;
  if (!picture) {
    return refuse(404, "That picture isn't one of yours");
  }
  const library = await libraryFor(db, user, body.collectionId);
  if (!library) {
    return refuse(403, "You can't add pictures there");
  }
  const [there] = await db
    .select({ id: schema.collectionItems.id })
    .from(schema.collectionItems)
    .where(
      and(
        eq(schema.collectionItems.collectionId, library.id),
        eq(schema.collectionItems.url, picture.url)
      )
    )
    .limit(1);
  if (!there) {
    await addClientFile(getSql(), user.userId, library.id, picture);
  }
  return { body: { library }, status: 201 };
};
