import { and, desc, eq, sql } from "drizzle-orm";
import {
  cleanWords,
  type DeckCopy,
  MAX_STATIONERY_NAME,
} from "../../config/clientBrand.js";
import { isVisitorText, withAllTextOpen } from "../../config/visitorText.js";
import { brandDeckCopies, brandDecks } from "../../db/clientBrandsSchema.js";
import { loadItems } from "./boardItemsStore.js";
import type { Answer } from "./clientPortal.js";
import { type Db, UUID } from "./clientRecipeStore.js";
import type { getSql } from "./db.js";
import { sanitizeText } from "./httpUrl.js";

/**
 * A client's own words in a design made on the canvas (a card, a letterhead,
 * a slide deck: db/patches/073). A copy holds words and nothing else, and
 * only for the text layers open to change: every one on a slide deck, and
 * on a card or letterhead those the studio opened ("Let visitors edit
 * these words"). How the piece looks is always the studio's board.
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
    updatedAt: row.updatedAt.toISOString(),
    words: cleanWords(row.words),
  }));
};

/** The text layers of a design's board that a client may change. */
const openLayers = async (
  sqlOf: Sql,
  db: Db,
  kitId: string,
  deckId: string
): Promise<Set<string> | null> => {
  const [deck] = UUID.test(deckId)
    ? await db
        .select({ boardId: brandDecks.boardId, kind: brandDecks.kind })
        .from(brandDecks)
        .where(and(eq(brandDecks.id, deckId), eq(brandDecks.kitId, kitId)))
        .limit(1)
    : [];
  if (!deck) {
    return null;
  }
  const loaded = await loadItems(sqlOf, deck.boardId);
  // As the deck is served (clientBrands.ts deckBoard): all of a slide
  // deck's words are open.
  const items = deck.kind === "slides" ? withAllTextOpen(loaded) : loaded;
  return new Set(items.filter(isVisitorText).map((item) => item.id));
};

export const saveCopy = async (
  sqlOf: Sql,
  db: Db,
  userId: string,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const deckId = text(body.deckId);
  const open = await openLayers(sqlOf, db, kitId, deckId);
  if (!open) {
    return refuse(404, "That design was taken away. Start from another.");
  }
  const name = sanitizeText(text(body.name)).slice(0, MAX_STATIONERY_NAME);
  if (!name) {
    return refuse(400, "Give it a name first");
  }
  const words = cleanWords(body.words, open);
  const id = text(body.id);
  if (!id) {
    const [made] = await db
      .insert(brandDeckCopies)
      .values({ createdBy: userId, deckId, kitId, name, words })
      .returning({ id: brandDeckCopies.id });
    return { body: { id: made?.id }, status: 201 };
  }
  const saved = UUID.test(id)
    ? await db
        .update(brandDeckCopies)
        .set({ name, updatedAt: sql`now()`, words })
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
