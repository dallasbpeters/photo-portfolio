import { TASK_SPEND_CENTS } from "../../config/assetSkills.js";
import { type BrandKitDoc, EMPTY_KIT } from "../../config/brandKit.js";
import {
  COVER_MODELS,
  coverCents,
  coverCost,
  MAX_COVER_REFERENCES,
} from "../../config/coverModels.js";
import { COVER_SIZES, coverSize } from "../../config/coverScene.js";
import type { Sql } from "./assetLibrary.js";
import { loadKit, loadKits } from "./brandKitStore.js";
import { MAX_COLLECTION_ITEMS, MAX_ITEM_TITLE } from "./collections.js";
import {
  CoverError,
  coverImage,
  type DrawnCover,
  readCoverRequest,
} from "./coverImage.js";
import { type McpTool, ToolError } from "./mcp.js";
import type { ToolCtx } from "./mcpTools.js";

/**
 * The cover maker as an agent's tool (agentTask.ts): the same covers as the
 * Covers page, saved to a collection as they are drawn.
 *
 * Every picture is billed to fal, so a run has limits of its own: a number of
 * covers, a share of the run's money, and no cover started that could not be
 * finished before the run ends. What a cover may cost is set aside before it
 * is drawn, since several can be asked for at once.
 */

/** The most covers one run makes. */
export const COVERS_PER_RUN = 4;
/** Kept back from the run's money for Claude's own work. */
const CLAUDE_CENTS = 60;
/** What the part of a price fal doesn't list is counted as. */
const UNLISTED_CENTS = 30;
/** A cover needs this long to be worth starting. */
const MIN_DRAW_MS = 75_000;
/** Kept back from the run's time, to save the cover and write the report. */
const WRAP_UP_MS = 25_000;

/** One run's covers so far, shared with the run's spending limit. */
export interface CoverRun {
  cents: number;
  count: number;
  deadline: number;
  /** The last save, so covers drawn together don't each make the collection. */
  saving: Promise<void>;
}

export const coverRun = (deadline: number): CoverRun => ({
  cents: 0,
  count: 0,
  deadline,
  saving: Promise.resolve(),
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NEW_COLLECTION = "Story covers";

const words = (value: unknown, max = 200): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** The brand named, by its id or its name; none when none was. */
const brandOf = async (
  sql: Sql,
  asked: string
): Promise<{ doc: BrandKitDoc; name: string | null }> => {
  if (!asked) {
    return { doc: EMPTY_KIT, name: null };
  }
  const kit = UUID.test(asked)
    ? await loadKit(sql, asked)
    : (await loadKits(sql)).find(
        (k) => k.name.toLowerCase() === asked.toLowerCase()
      );
  if (!kit) {
    throw new ToolError(
      `No brand kit called "${asked}". See list_brand_kits for their names.`
    );
  }
  return { doc: kit.resolvedDoc, name: kit.name };
};

interface Place {
  /** Null until the first cover makes it. */
  id: string | null;
  name: string;
}

/** Where covers go, found before any is paid for. */
const placeOf = async (sql: Sql, asked: string): Promise<Place> => {
  const wanted = asked || NEW_COLLECTION;
  const [found] = (await sql`
    SELECT c.id, c.name, count(i.id)::int AS files
    FROM collections c LEFT JOIN collection_items i ON i.collection_id = c.id
    WHERE c.id::text = ${wanted.toLowerCase()} OR lower(c.name) = ${wanted.toLowerCase()}
    GROUP BY c.id ORDER BY c.updated_at DESC LIMIT 1
  `) as { files: number; id: string; name: string }[];
  if (found && found.files >= MAX_COLLECTION_ITEMS) {
    throw new ToolError(`The collection ${found.name} is full.`);
  }
  if (!found && wanted !== NEW_COLLECTION) {
    throw new ToolError(
      `No collection called "${asked}". See list_collections for their names.`
    );
  }
  return { id: found?.id ?? null, name: found?.name ?? NEW_COLLECTION };
};

const save = async (
  sql: Sql,
  place: Place,
  cover: DrawnCover,
  title: string
): Promise<void> => {
  // Looked for again: another cover of this run may have just made it.
  const id = place.id ?? (await placeOf(sql, place.name)).id;
  const [made] = id
    ? [{ id }]
    : ((await sql`
        INSERT INTO collections (name) VALUES (${place.name}) RETURNING id
      `) as { id: string }[]);
  if (!made) {
    throw new Error("The collection was not created");
  }
  await sql`
    INSERT INTO collection_items
      (collection_id, url, title, alt, width, height, kind, sort_order)
    SELECT ${made.id}::uuid, ${cover.url}::text, ${title}::text,
      ${cover.scene.slice(0, MAX_ITEM_TITLE)}::text, ${cover.width}::int,
      ${cover.height}::int, 'image', coalesce(max(sort_order), 0) + 1
    FROM collection_items WHERE collection_id = ${made.id}::uuid
    ON CONFLICT (collection_id, url) DO NOTHING
  `;
  await sql`UPDATE collections SET updated_at = now() WHERE id = ${made.id}`;
};

/** Sets a cover's cost aside, or says why the run can't make it. */
export const reserve = (run: CoverRun, cents: number, now: number): void => {
  if (run.count >= COVERS_PER_RUN) {
    throw new ToolError(
      `This run has made its ${COVERS_PER_RUN} covers. Report which are left.`
    );
  }
  if (run.cents + cents > TASK_SPEND_CENTS - CLAUDE_CENTS) {
    throw new ToolError(
      "This run has no money left for that cover. Report which are left."
    );
  }
  if (run.deadline - now < MIN_DRAW_MS + WRAP_UP_MS) {
    throw new ToolError(
      "This run has no time left to draw another. Report which are left."
    );
  }
  run.cents += cents;
  run.count += 1;
};

const MODEL_LINES = COVER_MODELS.map(
  (m) =>
    `${m.id}: ${m.label}, ${coverCost(m, coverSize("cover"), 1)}${m.unlisted ? " and more" : ""}, references: ${m.references}. ${m.note}`
).join(" ");

export const makeCoverTool = (run: CoverRun): McpTool<ToolCtx> => ({
  description: `Draw one story cover and save it to a collection. It costs real money each time, so call it only for a cover the task asks for. Several can be drawn at once by calling it several times together. Models: ${MODEL_LINES} References are pictures by https address (from library_list): use "style" to draw like one, "subject" to put what it shows in the picture.`,
  inputSchema: {
    properties: {
      brand: {
        description:
          "A brand kit's name or id. The picture is drawn in all of its colors.",
        type: "string",
      },
      collection: {
        description: `The collection to save to, by name or id. ${NEW_COLLECTION} without one.`,
        type: "string",
      },
      exact: { type: "boolean" },
      idea: {
        description:
          "What the story is about; a scene is found for it. Or, with exact, the scene itself.",
        type: "string",
      },
      model: { enum: COVER_MODELS.map((m) => m.id), type: "string" },
      references: {
        items: {
          properties: {
            url: { type: "string" },
            use: { enum: ["style", "subject"], type: "string" },
          },
          required: ["url"],
          type: "object",
        },
        maxItems: MAX_COVER_REFERENCES,
        type: "array",
      },
      size: { enum: COVER_SIZES.map((s) => s.id), type: "string" },
      title: { description: "What to call the file", type: "string" },
    },
    required: ["idea"],
    type: "object",
  },
  name: "make_cover",
  run: async (args, { sql }) => {
    let req: ReturnType<typeof readCoverRequest>;
    try {
      req = readCoverRequest({
        exact: args.exact,
        idea: args.idea,
        model: args.model,
        references: args.references,
        size: args.size,
      });
    } catch (e) {
      throw e instanceof CoverError ? new ToolError(e.message) : e;
    }
    const [brand, place] = await Promise.all([
      brandOf(sql, words(args.brand)),
      placeOf(sql, words(args.collection)),
    ]);
    const sent = req.references.length;
    const [, listed] = coverCents(req.model, req.size, 1, sent);
    const cents = listed + (req.model.unlisted ? UNLISTED_CENTS : 0);
    reserve(run, cents, Date.now());
    // A failure can come after fal has billed, so its cost stays counted.
    const cover = await coverImage(
      brand.doc,
      req,
      run.deadline - Date.now() - WRAP_UP_MS
    ).catch((e: unknown) => {
      console.error("[covers] agent", e);
      throw new ToolError(
        e instanceof Error ? e.message : "The cover couldn't be drawn"
      );
    });
    const title = (words(args.title) || req.idea).slice(0, MAX_ITEM_TITLE);
    const saved = run.saving.then(() => save(sql, place, cover, title));
    run.saving = saved.catch(() => undefined);
    await saved;
    return {
      brand: brand.name,
      cost: coverCost(req.model, req.size, 1, sent),
      model: req.model.label,
      savedTo: place.name,
      scene: cover.scene,
      url: cover.url,
    };
  },
  writes: true,
});
