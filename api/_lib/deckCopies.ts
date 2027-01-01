import { and, desc, eq, sql } from "drizzle-orm";
import {
  cleanWords,
  type DeckCopy,
  MAX_STATIONERY_NAME,
} from "../../config/clientBrand.js";
import { cleanTexts } from "../../config/deckTexts.js";
import { containedBy, withinFrame } from "../../config/graph.js";
import { isVisitorText, withAllTextOpen } from "../../config/visitorText.js";
import { brandDeckCopies, brandDecks } from "../../db/clientBrandsSchema.js";
import { loadItems } from "./boardItemsStore.js";
import { componentsUsedBy } from "./brandComponents.js";
import type { Answer } from "./clientPortal.js";
import { type Db, UUID } from "./clientRecipeStore.js";
import type { getSql } from "./db.js";
import { sanitizeText } from "./httpUrl.js";

/**
 * A client's own words in a design made on the canvas (a card, a letterhead,
 * a slide deck: db/patches/073). A copy holds words and nothing else, and
 * only for the text layers open to change: every one on a slide deck, and
 * on a card or letterhead those the studio opened ("Let visitors edit
 * these words"). It may also hold its own text elements (config/
 * deckTexts.ts): each line of the design's words, moved or changed, and
 * any the client added. Everything else is always the studio's board.
 *
 * The caller has checked that the brand is open to whoever asks.
 */

type Sql = ReturnType<typeof getSql>;

const refuse = (status: number, error: string): Answer => ({
  body: { error },
  status,
});

const text = (value: unknown): string =>
  typeof value === "string" ? value : "";

/** Every copy made for this brand's designs, newest first. */
export const copiesOf = async (db: Db, kitId: string): Promise<DeckCopy[]> => {
  const rows = await db
    .select()
    .from(brandDeckCopies)
    .where(eq(brandDeckCopies.kitId, kitId))
    .orderBy(desc(brandDeckCopies.updatedAt));
  return rows.map((row) => ({
    deckId: row.deckId,
    id: row.id,
    name: row.name,
    texts: cleanTexts(row.texts),
    updatedAt: row.updatedAt.toISOString(),
    words: cleanWords(row.words),
  }));
};

/**
 * The text layers of a design's board that a client may change, and the
 * frames (sides, pages) a client's own text elements may sit on.
 */
const openLayers = async (
  sqlOf: Sql,
  db: Db,
  kitId: string,
  deckId: string
): Promise<{ frames: Set<string>; open: Set<string> } | null> => {
  const [deck] = UUID.test(deckId)
    ? await db
        .select({
          boardId: brandDecks.boardId,
          frameId: brandDecks.frameId,
          pairedDeckId: brandDecks.pairedDeckId,
        })
        .from(brandDecks)
        .where(and(eq(brandDecks.id, deckId), eq(brandDecks.kitId, kitId)))
        .limit(1)
    : [];
  if (!deck) {
    return null;
  }
  const [loaded, paired] = await Promise.all([
    loadItems(sqlOf, deck.boardId),
    deck.pairedDeckId
      ? db
          .select({
            boardId: brandDecks.boardId,
            frameId: brandDecks.frameId,
          })
          .from(brandDecks)
          .where(
            and(
              eq(brandDecks.id, deck.pairedDeckId),
              eq(brandDecks.kitId, kitId),
              eq(brandDecks.kind, "card")
            )
          )
          .limit(1)
          .then(async ([back]) =>
            back
              ? {
                  frameId: back.frameId,
                  items: await loadItems(sqlOf, back.boardId),
                }
              : null
          )
      : Promise.resolve(null),
  ]);
  // As the design is served (clientBrands.ts deckBoard): all its words
  // are open, whatever kind of design it is.
  const pairedItems = paired?.items ?? [];
  const opened = withAllTextOpen([...loaded, ...pairedItems]);
  const graphItems = opened.map((item) => ({
    ...item,
    height: Number(item.height),
    width: Number(item.width),
    x: Number(item.x),
    y: Number(item.y),
  }));
  const frameIds = [deck.frameId, paired?.frameId].filter(
    (frameId): frameId is string => Boolean(frameId)
  );
  const shown = new Set(
    graphItems
      .filter(
        (item) =>
          item.kind === "frame" &&
          (frameIds.length === 0 || frameIds.includes(item.id))
      )
      .flatMap((frame) => [
        frame.id,
        ...(frameIds.length > 0
          ? containedBy(frame, graphItems)
          : withinFrame(frame, graphItems)
        ).map((item) => item.id),
      ])
  );
  const items = opened.filter((item) => shown.has(item.id));
  const frames = new Set(
    items.filter((item) => item.kind === "frame").map((item) => item.id)
  );
  const open = new Set(items.filter(isVisitorText).map((item) => item.id));
  const components = await componentsUsedBy(sqlOf, items);
  const byId = new Map(
    components.map((component) => [component.id, component])
  );
  for (const item of items) {
    if (
      item.kind !== "component" ||
      !item.config ||
      typeof item.config !== "object"
    ) {
      continue;
    }
    const componentId = (item.config as Record<string, unknown>).component;
    const component =
      typeof componentId === "string" ? byId.get(componentId) : undefined;
    for (const prop of component?.props ?? []) {
      if (prop.type === "text" && prop.overridable !== false) {
        open.add(`${item.id}:${prop.id}`);
      }
    }
  }
  return { frames, open };
};

export const saveCopy = async (
  sqlOf: Sql,
  db: Db,
  userId: string,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const deckId = text(body.deckId);
  const layers = await openLayers(sqlOf, db, kitId, deckId);
  if (!layers) {
    return refuse(404, "That design was taken away. Start from another.");
  }
  const name = sanitizeText(text(body.name)).slice(0, MAX_STATIONERY_NAME);
  if (!name) {
    return refuse(400, "Give it a name first");
  }
  const words = cleanWords(body.words, layers.open);
  const texts = cleanTexts(body.texts, layers.frames);
  const id = text(body.id);
  if (!id) {
    const [made] = await db
      .insert(brandDeckCopies)
      .values({ createdBy: userId, deckId, kitId, name, texts, words })
      .returning({ id: brandDeckCopies.id });
    return { body: { id: made?.id }, status: 201 };
  }
  const saved = UUID.test(id)
    ? await db
        .update(brandDeckCopies)
        .set({ name, texts, updatedAt: sql`now()`, words })
        .where(
          and(
            eq(brandDeckCopies.id, id),
            eq(brandDeckCopies.kitId, kitId),
            eq(brandDeckCopies.deckId, deckId)
          )
        )
        .returning({ id: brandDeckCopies.id })
    : [];
  return saved.length > 0
    ? { body: { id }, status: 200 }
    : refuse(404, "That one was deleted. Save it as a new one.");
};

export const deleteCopy = async (
  db: Db,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const id = text(body.id);
  if (!UUID.test(id)) {
    return refuse(400, "Which one?");
  }
  await db
    .delete(brandDeckCopies)
    .where(and(eq(brandDeckCopies.id, id), eq(brandDeckCopies.kitId, kitId)));
  return { body: null, status: 204 };
};
