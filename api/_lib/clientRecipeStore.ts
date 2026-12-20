import { and, eq, inArray, sql } from "drizzle-orm";
import {
  type ClientRun,
  type FieldSetting,
  finalNodesOf,
  runOrderOf,
} from "../../config/clientRecipes.js";
import {
  clientRecipes,
  collectionMembers,
  recipeMembers,
  type recipeRuns,
  recipeUsage,
} from "../../db/clientRecipesSchema.js";
import { type getDb, schema } from "./orm.js";
import { versionContent } from "./recipeStore.js";

/**
 * Reading client recipes and their runs (db/patches/071_client_recipes.sql),
 * for the two modules that act on them: clientRecipes.ts and
 * clientRecipeRun.ts.
 */

export type Db = ReturnType<typeof getDb>;
export type RunRow = typeof recipeRuns.$inferSelect;
export type SetupRow = typeof clientRecipes.$inferSelect;

/** What one node of a run has made so far. */
export interface NodeProgress {
  done: boolean;
  result: Record<string, unknown>;
}

export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type VersionContent = ReturnType<typeof versionContent>;

/** A version's graph and inputs, by version id. */
export const loadVersions = async (
  db: Db,
  ids: string[]
): Promise<Map<string, VersionContent>> => {
  if (ids.length === 0) {
    return new Map();
  }
  const rows = await db
    .select()
    .from(schema.recipeVersions)
    .where(inArray(schema.recipeVersions.id, [...new Set(ids)]));
  return new Map(
    rows.map((row) => [
      row.id,
      versionContent({
        created_at: row.createdAt,
        declared_inputs: row.declaredInputs,
        graph: row.graph,
        id: row.id,
        recipe_id: row.recipeId,
        unverified: row.unverified,
        version: row.version,
      }),
    ])
  );
};

/** The recipe's setup, if this client may run it. */
export const setupFor = async (
  db: Db,
  userId: string,
  recipeId: string
): Promise<SetupRow | null> => {
  const [row] = await db
    .select({ setup: clientRecipes })
    .from(clientRecipes)
    .innerJoin(
      recipeMembers,
      eq(recipeMembers.recipeId, clientRecipes.recipeId)
    )
    .where(
      and(
        eq(clientRecipes.recipeId, recipeId),
        eq(recipeMembers.userId, userId)
      )
    )
    .limit(1);
  return row?.setup ?? null;
};

export const thisMonth = sql<string>`date_trunc('month', now())::date`;

/** Pictures this client has left, for each of these recipes. */
export const usedThisMonth = async (
  db: Db,
  userId: string
): Promise<Map<string, number>> => {
  const rows = await db
    .select({ recipeId: recipeUsage.recipeId, used: recipeUsage.used })
    .from(recipeUsage)
    .where(
      and(eq(recipeUsage.userId, userId), eq(recipeUsage.month, thisMonth))
    );
  return new Map(rows.map((row) => [row.recipeId, row.used]));
};

export const progressOf = (run: RunRow): Record<string, NodeProgress> =>
  (run.nodes ?? {}) as Record<string, NodeProgress>;

export const settingsOf = (value: unknown): FieldSetting[] =>
  Array.isArray(value) ? (value as FieldSetting[]) : [];

interface Picture {
  height: number | null;
  url: string;
  width: number | null;
}

/** The finished pictures of a run: the recipe's last ones, none in between. */
export const picturesOf = (
  run: RunRow,
  version: VersionContent | undefined
): Picture[] => {
  if (!version) {
    return [];
  }
  const progress = progressOf(run);
  return finalNodesOf(version.graph).flatMap((key) => {
    const { variations } = progress[key]?.result ?? {};
    return (Array.isArray(variations) ? variations : [])
      .filter((v): v is Picture => typeof v?.url === "string")
      .map(({ height, url, width }) => ({
        height: height ?? null,
        url,
        width: width ?? null,
      }));
  });
};

/** Which of these files are already in a collection this client sees. */
export const savedUrls = async (
  db: Db,
  userId: string,
  urls: string[]
): Promise<Set<string>> => {
  if (urls.length === 0) {
    return new Set();
  }
  const rows = await db
    .selectDistinct({ url: schema.collectionItems.url })
    .from(schema.collectionItems)
    .innerJoin(
      collectionMembers,
      eq(collectionMembers.collectionId, schema.collectionItems.collectionId)
    )
    .where(
      and(
        eq(collectionMembers.userId, userId),
        inArray(schema.collectionItems.url, urls)
      )
    );
  return new Set(rows.map((row) => row.url));
};

/**
 * A run as the client gets it: steps, pictures and a plain sentence. The graph,
 * the models, the prompts and the real error stay here.
 */
export const toClientRun = (
  run: RunRow,
  version: VersionContent | undefined,
  saved: ReadonlySet<string>
): ClientRun => {
  const progress = progressOf(run);
  const order = version ? runOrderOf(version.graph) : [];
  return {
    createdAt: run.createdAt.toISOString(),
    error: run.error,
    id: run.id,
    images: picturesOf(run, version).map((picture) => ({
      ...picture,
      saved: saved.has(picture.url),
    })),
    recipeId: run.recipeId,
    status: run.status as ClientRun["status"],
    step: order.filter((key) => progress[key]?.done).length,
    steps: order.length,
  };
};
