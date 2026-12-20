import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { runOrderOf } from "../../config/clientRecipes.js";
import { steerOf } from "../../config/steer.js";
import { recipeRuns, recipeUsage } from "../../db/clientRecipesSchema.js";
import { loopsOf, produce } from "../boards/[id]/run/capabilities.js";
import { paletteHexesOf } from "../boards/[id]/run/outputs.js";
import { prepare } from "../boards/[id]/run/prepare.js";
import { buildResult, stampProvenance } from "../boards/[id]/run/results.js";
import { asObject, toGraphWires } from "../boards/[id]/run/rows.js";
import type { BoardItemRow, BoardWireRow } from "./boards.js";
import { brandVersionOf, withBrandKits } from "./brandBrief.js";
import { brandLogoOf } from "./brandLogo.js";
import type { Answer } from "./clientPortal.js";
import { runRowsOf } from "./clientRecipeRows.js";
import {
  type Db,
  loadVersions,
  type NodeProgress,
  picturesOf,
  progressOf,
  type RunRow,
  savedUrls,
  settingsOf,
  setupFor,
  thisMonth,
  toClientRun,
  UUID,
  type VersionContent,
} from "./clientRecipeStore.js";
import { getSql } from "./db.js";
import { withElements } from "./elementBrief.js";
import { loadModelDefs } from "./modelStore.js";
import { getDb } from "./orm.js";
import { steerPrompt } from "./steerPrompt.js";

/**
 * One step of a client's run: one picture of one node.
 *
 * One per request for the reason a board run is (api/boards/[id]/run.ts): a
 * generation can take two minutes and a recipe has several. The browser asks
 * again until the run is over, and the server alone decides what comes next.
 *
 * Every picture is counted against the client's month before the model is
 * called, and given back if the call fails.
 */

/** Longer than a request may live (300s), so a claim outlives its worker. */
const CLAIM = sql`now() + interval '6 minutes'`;

const FAILED =
  "That didn't work. Try other words or another picture, or ask us about it.";
const SPENT = "You have made all your pictures for this month.";

/** A run that cannot go on: what the client reads, and what really happened. */
class RunStopped extends Error {
  readonly detail: string | null;
  constructor(message: string, detail: string | null) {
    super(message);
    this.detail = detail;
  }
}

/** Takes the run for this request, or null when another one has it. */
const claim = async (db: Db, runId: string): Promise<RunRow | null> => {
  const [row] = await db
    .update(recipeRuns)
    .set({ busyUntil: CLAIM })
    .where(
      and(
        eq(recipeRuns.id, runId),
        eq(recipeRuns.status, "running"),
        or(isNull(recipeRuns.busyUntil), lt(recipeRuns.busyUntil, sql`now()`))
      )
    )
    .returning();
  return row ?? null;
};

/** Lets go of the run, with whatever changed. */
const release = async (
  db: Db,
  runId: string,
  change: Partial<typeof recipeRuns.$inferInsert>
): Promise<RunRow | undefined> => {
  const [row] = await db
    .update(recipeRuns)
    .set({ ...change, busyUntil: null, updatedAt: sql`now()` })
    .where(eq(recipeRuns.id, runId))
    .returning();
  return row;
};

/**
 * Counts pictures against the month, or refuses. One statement, so two runs at
 * once cannot both take the last one. Answers how to give them back.
 */
export const takePictures = async (
  db: Db,
  run: Pick<RunRow, "recipeId" | "userId">,
  count: number,
  limit: number
): Promise<(() => Promise<void>) | null> => {
  if (count === 0) {
    return () => Promise.resolve();
  }
  if (count > limit) {
    return null;
  }
  const [taken] = await db
    .insert(recipeUsage)
    .values({
      month: thisMonth,
      recipeId: run.recipeId,
      used: count,
      userId: run.userId,
    })
    .onConflictDoUpdate({
      set: { used: sql`${recipeUsage.used} + ${count}` },
      setWhere: sql`${recipeUsage.used} + ${count} <= ${limit}`,
      target: [recipeUsage.recipeId, recipeUsage.userId, recipeUsage.month],
    })
    .returning({ month: recipeUsage.month });
  if (!taken) {
    return null;
  }
  return async () => {
    // By the month they were taken in: a run can end in the next one.
    await db
      .update(recipeUsage)
      .set({ used: sql`greatest(0, ${recipeUsage.used} - ${count})` })
      .where(
        and(
          eq(recipeUsage.recipeId, run.recipeId),
          eq(recipeUsage.userId, run.userId),
          eq(recipeUsage.month, taken.month)
        )
      );
  };
};

/** Which picture of the batch is next: the first this run has not made. */
const nextVariation = (result: Record<string, unknown>): number => {
  const made = Array.isArray(result.variations) ? result.variations : [];
  const gap = made.findIndex((variation) => !variation);
  return gap === -1 ? made.length : gap;
};

/** Makes one picture (or reads one, for an Analyse node) and folds it in. */
const runNode = async (
  db: Db,
  run: RunRow,
  key: string,
  board: { rows: BoardItemRow[]; wires: BoardWireRow[] },
  limit: number
): Promise<NodeProgress> => {
  const { rows, wires } = board;
  const models = await loadModelDefs();
  // Forced: this run is new, so there is no earlier result to skip to.
  const prepared = await prepare(rows, wires, key, true, models);
  if (prepared.ready === null) {
    throw new RunStopped(FAILED, JSON.stringify(prepared.body));
  }
  const { capability, fingerprint, item, jobs, model, prompt } = prepared.ready;
  const { sourceImageUrls } = prepared.ready;
  const before = progressOf(run)[key]?.result ?? {};
  const variation = nextVariation(before);
  const job = jobs[variation];

  // A loop is another paid picture. Reading one (Analyse) makes none.
  const pictures = capability === "fal.image" ? loopsOf(item.config) : 1;
  const count = capability === "fal.describe" ? 0 : pictures;
  const giveBack = await takePictures(db, run, count, limit);
  if (!giveBack) {
    throw new RunStopped(SPENT, null);
  }
  try {
    const typed = job?.prompt ?? prompt;
    const steered =
      capability === "fal.image"
        ? await steerPrompt(typed ?? "", steerOf(item.config))
        : null;
    const sent = steered?.prompt ?? typed;
    const produced = await produce(capability, models, {
      blendImageUrls: job?.blendWith ?? [],
      brandLogo: brandLogoOf(key, rows, wires),
      item,
      model,
      palette: paletteHexesOf(key, rows, toGraphWires(wires)),
      prompt: sent,
      sourceImageUrl: job?.image ?? null,
      sourceImageUrls,
      sourceMaskUrl: job?.mask ?? null,
      variation,
    });
    const result = buildResult(
      produced,
      before,
      fingerprint,
      variation,
      jobs.length,
      stampProvenance({
        brandKitVersionId: brandVersionOf(rows),
        inputs: [job?.image, job?.mask, ...sourceImageUrls].filter(
          (url): url is string => typeof url === "string"
        ),
        model,
        prompt: sent ?? null,
        recipeVersionId: run.recipeVersionId,
        settings: item.config,
        steered: steered?.change ?? null,
      })
    );
    return {
      done: produced.kind === "text" || variation + 1 >= jobs.length,
      result,
    };
  } catch (err) {
    await giveBack();
    throw err;
  }
};

/** Does the next step of a claimed run, and says what to write down. */
const advance = async (
  db: Db,
  run: RunRow,
  version: VersionContent,
  limit: number
): Promise<Partial<typeof recipeRuns.$inferInsert>> => {
  const progress = progressOf(run);
  const order = runOrderOf(version.graph);
  const key = order.find((candidate) => !progress[candidate]?.done);
  if (!key) {
    return { status: "succeeded" };
  }
  const board = runRowsOf(
    version,
    settingsOf(run.fields),
    asObject(run.inputs) as Record<string, string>,
    progress
  );
  const store = getSql();
  const rows = await withBrandKits(
    store,
    await withElements(store, board.rows)
  );
  const made = await runNode(db, run, key, { rows, wires: board.wires }, limit);
  const nodes = { ...progress, [key]: made };
  const isOver = order.every((candidate) => nodes[candidate]?.done);
  return { nodes, status: isOver ? "succeeded" : "running" };
};

const failureOf = (err: unknown): Partial<typeof recipeRuns.$inferInsert> => {
  if (err instanceof RunStopped) {
    return { error: err.message, errorDetail: err.detail, status: "failed" };
  }
  console.error("Client recipe run failed", err);
  return {
    error: FAILED,
    errorDetail: err instanceof Error ? err.message : String(err),
    status: "failed",
  };
};

/**
 * The next step of one of the client's runs. Answers the run as it is now, and
 * `busy` when another request is already working on it.
 */
export const stepRun = async (
  userId: string,
  runId: unknown
): Promise<Answer> => {
  const db = getDb();
  const [found] =
    typeof runId === "string" && UUID.test(runId)
      ? await db
          .select()
          .from(recipeRuns)
          .where(and(eq(recipeRuns.id, runId), eq(recipeRuns.userId, userId)))
          .limit(1)
      : [];
  if (!found) {
    return { body: { error: "That run isn't yours" }, status: 404 };
  }
  // Read each time: a share taken back stops a run that is under way.
  const setup = await setupFor(db, userId, found.recipeId);
  if (!setup) {
    return {
      body: { error: "That recipe isn't shared with you" },
      status: 403,
    };
  }
  const version = (await loadVersions(db, [found.recipeVersionId])).get(
    found.recipeVersionId
  );
  const run = await claim(db, found.id);
  let latest = found;
  if (run && version) {
    const change = await advance(db, run, version, setup.monthlyLimit).catch(
      failureOf
    );
    latest = (await release(db, run.id, change)) ?? run;
  }
  const saved = await savedUrls(
    db,
    userId,
    picturesOf(latest, version).map((picture) => picture.url)
  );
  return {
    body: {
      busy: !run && latest.status === "running",
      run: toClientRun(latest, version, saved),
    },
    status: 200,
  };
};
