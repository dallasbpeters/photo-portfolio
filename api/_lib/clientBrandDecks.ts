import { and, eq, sql } from "drizzle-orm";
import type { DeckKind } from "../../config/clientBrand.js";
import { containedBy, withinFrame } from "../../config/graph.js";
import {
  isSlideDeliverable,
  isStationeryDeliverable,
  stationeryKindOf,
} from "../../config/kitDeliverables.js";
import { withAllTextOpen } from "../../config/visitorText.js";
import { brandDecks } from "../../db/clientBrandsSchema.js";
import { loadKit } from "./brandKitStore.js";
import {
  mayOpen,
  NOT_SHARED,
  refuse,
  type Session,
  type Sql,
  text,
} from "./clientBrandAccess.js";
import type { Answer } from "./clientPortal.js";
import { type Db, UUID } from "./clientRecipeStore.js";
import { readBoard } from "./socialClient.js";

/**
 * A shared brand's decks, for the client area (clientBrands.ts): reading one's
 * board, and opening a deck for a canvas deliverable.
 */

/**
 * A deck's board: its frames and what sits on them. Anything beside them on
 * the board is the studio's work in progress, and stays there.
 */
export const deckBoard = async (
  sqlOf: Sql,
  db: Db,
  user: Session,
  id: string
): Promise<Answer> => {
  const [deck] = UUID.test(id)
    ? await db.select().from(brandDecks).where(eq(brandDecks.id, id)).limit(1)
    : [];
  if (!(deck && (await mayOpen(db, user, deck.kitId)))) {
    return refuse(403, "That slide deck isn't shared with you");
  }
  const board = await readBoard(sqlOf, deck.boardId);
  if (!board) {
    return refuse(404, "That slide deck wasn't found");
  }
  // Every word in a canvas design is the client's to fill in: a slide, a
  // card, a letterhead or any other frame. Only the words; the design stays
  // the studio's.
  const items = withAllTextOpen(board.items ?? []);
  const frames = items.filter(
    (item) =>
      item.kind === "frame" && (!deck.frameId || item.id === deck.frameId)
  );
  const shown = new Set(
    frames.flatMap((frame) => [
      frame.id,
      ...(deck.frameId
        ? containedBy(frame, items)
        : withinFrame(frame, items)
      ).map((item) => item.id),
    ])
  );
  const visibleItems = items.filter((item) => shown.has(item.id));
  const componentIds = new Set(
    visibleItems
      .filter((item) => item.kind === "component")
      .map((item) =>
        item.config && typeof item.config === "object"
          ? (item.config as Record<string, unknown>).component
          : null
      )
      .filter(
        (componentId): componentId is string => typeof componentId === "string"
      )
  );
  return {
    body: {
      ...board,
      components: board.components.filter((component) =>
        componentIds.has(component.id)
      ),
      items: visibleItems,
      title: deck.name,
    },
    status: 200,
  };
};

/** A client can fill any saved canvas frame deliverable, including older ones. */
export const ensureDeliverableDeck = async (
  sqlOf: Sql,
  db: Db,
  user: Session,
  body: Record<string, unknown>
): Promise<Answer> => {
  const kitId = text(body.kitId);
  const boardId = text(body.boardId);
  const itemId = text(body.itemId);
  if (!(await mayOpen(db, user, kitId))) {
    return NOT_SHARED;
  }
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
    // A slide is part of its canvas's one deck: never a deck of its own.
    const [deck] = await db
      .select({ id: brandDecks.id })
      .from(brandDecks)
      .where(
        and(
          eq(brandDecks.kitId, kitId),
          eq(brandDecks.boardId, boardId),
          eq(brandDecks.kind, "slides"),
          sql`${brandDecks.frameId} IS NULL`
        )
      )
      .limit(1);
    if (deck) {
      return { body: { frameId: frame.id, id: deck.id }, status: 200 };
    }
    const [made] = await db
      .insert(brandDecks)
      .values({
        boardId,
        frameId: null,
        kind: "slides",
        kitId,
        name: board?.title?.trim() || "Presentation",
      })
      .returning({ id: brandDecks.id });
    return made
      ? { body: { frameId: frame.id, id: made.id }, status: 201 }
      : refuse(500, "That deliverable couldn't be opened");
  }
  if (isStationeryDeliverable(deliverable)) {
    kind = stationeryKindOf(deliverable.label);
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
