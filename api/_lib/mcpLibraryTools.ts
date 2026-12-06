import {
  applyFilters,
  cleanChange,
  cleanFilters,
  type LibraryAsset,
} from "../../config/assetLibrary.js";
import { listAssets, updateAssets } from "./assetLibrary.js";
import { describeWithClaude, visionReadable } from "./claudeVision.js";
import { type McpTool, ToolError } from "./mcp.js";
import type { ToolCtx } from "./mcpTools.js";

/**
 * The Library as tools: find files, change what is known about them, see the
 * collections, and look at a picture. Shared by the MCP and by agents that do
 * tasks (agentTask.ts), so both can work the Library the way the screen does.
 */

const MAX_LISTED = 100;

/** A file as a tool's answer: what it is, where it lives, what is decided. */
const asRow = (asset: LibraryAsset) => ({
  collections: asset.places
    .filter((place) => place.kind === "collection")
    .map((place) => ({ id: place.id, name: place.label })),
  inPortfolio: asset.places.some((place) => place.kind === "photo"),
  kind: asset.kind,
  notes: asset.notes,
  rating: asset.rating,
  status: asset.status,
  tags: asset.tags,
  title: asset.title,
  url: asset.url,
});

const libraryList: McpTool<ToolCtx> = {
  description:
    "Find files in the Library (every photo and collection item). Filter by words (q), tags (all must match), statuses (draft, review, approved, final), a collection id, or a minimum rating. Returns each file's url, title, tags, status, rating, notes and collections. Brand tags read brand:<kit id>.",
  inputSchema: {
    properties: {
      collection: { description: "A collection id", type: "string" },
      limit: { description: `At most ${MAX_LISTED}`, type: "number" },
      minRating: { type: "number" },
      q: { description: "Words to search for", type: "string" },
      statuses: { items: { type: "string" }, type: "array" },
      tags: { items: { type: "string" }, type: "array" },
    },
    type: "object",
  },
  name: "library_list",
  run: async (args, { sql }) => {
    const { assets } = await listAssets(sql);
    const limit = Math.min(MAX_LISTED, Math.max(1, Number(args.limit) || 50));
    const found = applyFilters(assets, cleanFilters(args));
    return {
      files: found.slice(0, limit).map(asRow),
      total: found.length,
    };
  },
};

const libraryUpdate: McpTool<ToolCtx> = {
  description:
    "Change Library files, by url: add or remove tags, set status (draft, review, approved, final), rating (0 to 5, 0 clears) or notes. Tags are added to what a file has, not put in place of it.",
  inputSchema: {
    properties: {
      addTags: { items: { type: "string" }, type: "array" },
      notes: { type: "string" },
      rating: { type: "number" },
      removeTags: { items: { type: "string" }, type: "array" },
      status: { type: "string" },
      urls: { items: { type: "string" }, type: "array" },
    },
    required: ["urls"],
    type: "object",
  },
  name: "library_update",
  run: async (args, { sql }) => {
    const changed = await updateAssets(
      sql,
      null,
      args.urls,
      cleanChange(args)
    ).catch((err: unknown) => {
      throw new ToolError(
        err instanceof Error ? err.message : "Couldn't change those files"
      );
    });
    return { changed };
  },
  writes: true,
};

const listCollections: McpTool<ToolCtx> = {
  description:
    "Every collection: its id, name, description and how many files it holds.",
  inputSchema: { properties: {}, type: "object" },
  name: "list_collections",
  run: async (_args, { sql }) =>
    sql`
      SELECT c.id, c.name, c.description, count(i.id)::int AS files
      FROM collections c LEFT JOIN collection_items i ON i.collection_id = c.id
      GROUP BY c.id ORDER BY lower(c.name)
    `,
};

const lookAtPicture: McpTool<ToolCtx> = {
  description:
    "Look at a picture by its https address and answer a question about it: what is in it, whether it fits a brief, what is wrong with it.",
  inputSchema: {
    properties: {
      question: { type: "string" },
      url: { type: "string" },
    },
    required: ["url", "question"],
    type: "object",
  },
  name: "look_at_picture",
  run: async (args) => {
    const url = typeof args.url === "string" ? args.url : "";
    if (!visionReadable(url)) {
      throw new ToolError("That address isn't a picture Claude can open");
    }
    return await describeWithClaude(
      [url],
      "You look at one picture for a design studio and answer plainly.",
      String(args.question ?? "Describe this picture.").slice(0, 1000)
    );
  },
};

export const LIBRARY_TOOLS: McpTool<ToolCtx>[] = [
  libraryList,
  libraryUpdate,
  listCollections,
  lookAtPicture,
];
