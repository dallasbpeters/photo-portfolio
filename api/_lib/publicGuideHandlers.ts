import type { VercelResponse } from "@vercel/node";
import type { getSql } from "./db.js";
import { designMdOf } from "./mcpBrandTools.js";
import {
  publicGuideBoard,
  publicGuideCollection,
  publicGuideKit,
} from "./publicGuide.js";

/**
 * What /api/brand-kits answers about a public brand guide to a reader with
 * no sign-in. Split from the endpoint to keep it under the size ceiling.
 */

type Sql = ReturnType<typeof getSql>;

/** A public guide's DESIGN.md, without the kit's references. */
export async function handlePublicDesignMd(
  sql: Sql,
  param: string,
  res: VercelResponse
) {
  const kit = await publicGuideKit(sql, param);
  if (!kit) {
    return res.status(404).json({ error: "This brand guide isn't public" });
  }
  res.setHeader("Content-Type", "text/markdown; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
  return res.status(200).send(designMdOf(kit));
}

/** A public guide's library collection, for its Imagery (_lib/publicGuide.ts). */
export async function handlePublicGuideCollection(
  sql: Sql,
  param: string,
  res: VercelResponse
) {
  const collection = await publicGuideCollection(sql, param);
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
  return collection
    ? res.status(200).json(collection)
    : res.status(404).json({ error: "This guide has no imagery collection" });
}

/** A public guide's board: what its kit points to (_lib/publicGuide.ts). */
export async function handlePublicGuideBoard(
  sql: Sql,
  param: string,
  boardId: string,
  res: VercelResponse
) {
  const board = await publicGuideBoard(sql, param, boardId);
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=30");
  return board
    ? res.status(200).json(board)
    : res.status(404).json({ error: "That post isn't in this guide" });
}

/** A kit's guide for a reader with no sign-in (see _lib/publicGuide.ts). */
export async function handlePublicGuide(
  sql: Sql,
  param: string,
  res: VercelResponse
) {
  const kit = await publicGuideKit(sql, param);
  if (!kit) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(404).json({ error: "This brand guide isn't public" });
  }
  res.setHeader(
    "Cache-Control",
    "public, max-age=0, s-maxage=30, stale-while-revalidate=300"
  );
  return res.status(200).json(kit);
}
