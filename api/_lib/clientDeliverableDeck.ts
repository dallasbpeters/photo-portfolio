import { and, eq } from "drizzle-orm";
import type { DeckKind } from "../../config/clientBrand.js";
import { withinFrame } from "../../config/graph.js";
import {
  isSlideDeliverable,
  isStationeryDeliverable,
} from "../../config/kitDeliverables.js";
import { brandDecks } from "../../db/clientBrandsSchema.js";
import { loadKit } from "./brandKitStore.js";
import type { Answer } from "./clientPortal.js";
import { type Db, UUID } from "./clientRecipeStore.js";
import type { getSql } from "./db.js";
import { readBoard } from "./socialClient.js";

/**
 * The deck a client fills a saved canvas deliverable through. The caller
 * (clientBrands.ts) has already checked that the kit is shared with this user.
 */

type Sql = ReturnType<typeof getSql>;

const LETTERHEAD = /letter\s*head/i;

const refuse = (status: number, error: string): Answer => ({
  body: { error },
  status,
});

const text = (value: unknown): string =>
  typeof value === "string" ? value : "";

/** A client can fill any saved canvas frame deliverable, including older ones. */
export const ensureDeliverableDeck = async (
  sqlOf: Sql,
  db: Db,
  body: Record<string, unknown>
): Promise<Answer> => {
  const kitId = text(body.kitId);
  const boardId = text(body.boardId);
  const itemId = text(body.itemId);
  if (!(UUID.test(boardId) && UUID.test(itemId))) {
    return refuse(400, "That deliverable couldn't be opened");
  }
  const kit = await loadKit(sqlOf, kitId);
  const deliverable = (kit?.resolvedDoc.deliverables ?? []).find(
    (one) => one.boardId === boardId && one.itemId === itemId
  );
  if (!deliverable) {
    return refuse(404, "That deliverable isn't shared with you");
  }
  const board = await readBoard(sqlOf, boardId);
  const items = board?.items ?? [];
  const frame = items.find(
    (item) =>
      item.kind === "frame" &&
      (item.id === itemId ||
        withinFrame(item, items).some((one) => one.id === itemId))
  );
  if (!frame) {
    return refuse(400, "Put this deliverable inside a canvas frame to edit it");
  }
  let kind: DeckKind = "deliverable";
  if (isSlideDeliverable(deliverable)) {
    kind = "slides";
  } else if (isStationeryDeliverable(deliverable)) {
    kind = LETTERHEAD.test(deliverable.label) ? "letterhead" : "card";
  }
  const [existing] = await db
    .select({ id: brandDecks.id })
    .from(brandDecks)
    .where(
      and(
        eq(brandDecks.kitId, kitId),
        eq(brandDecks.boardId, boardId),
        eq(brandDecks.frameId, frame.id)
      )
    )
    .limit(1);
  if (existing) {
    await db
      .update(brandDecks)
      .set({ kind, name: deliverable.label })
      .where(eq(brandDecks.id, existing.id));
    return { body: { frameId: frame.id, id: existing.id }, status: 200 };
  }
  const [created] = await db
    .insert(brandDecks)
    .values({
      boardId,
      frameId: frame.id,
      kind,
      kitId,
      name: deliverable.label,
    })
    .returning({ id: brandDecks.id });
  return created
    ? { body: { frameId: frame.id, id: created.id }, status: 201 }
    : refuse(500, "That deliverable couldn't be opened");
};
