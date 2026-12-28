import type { VercelRequest } from "@vercel/node";
import { and, asc, desc, eq, or, sql } from "drizzle-orm";
import {
  brandsInOrder,
  type ClientHome,
  cleanSides,
  type DeckKind,
  deckKindOf,
  familyOf,
  isStationeryKind,
  MAX_STATIONERY_NAME,
  type Stationery,
  type StationeryKind,
  toolsFor,
} from "../../config/clientBrand.js";
import { containedBy, withinFrame } from "../../config/graph.js";
import {
  isSlideDeliverable,
  isStationeryDeliverable,
  stationeryKindOf,
} from "../../config/kitDeliverables.js";
import { withAllTextOpen } from "../../config/visitorText.js";
import {
  brandClientTools,
  brandDecks,
  brandMembers,
  brandStationery,
} from "../../db/clientBrandsSchema.js";
import { recipeMembers } from "../../db/clientRecipesSchema.js";
import { originOf } from "./boardAccess.js";
import { addMadePicture, filesOf, moveFiles } from "./brandBoard.js";
import { kitCommentAction, listKitComments } from "./brandKitComments.js";
import { loadKit } from "./brandKitStore.js";
import type { Answer } from "./clientPortal.js";
import { type Db, UUID } from "./clientRecipeStore.js";
import { listBrandRecipes } from "./clientRecipes.js";
import { sidesToSave } from "./clientStationery.js";
import { type CollectionItemRow, rowToItemDto } from "./collections.js";
import type { getSql } from "./db.js";
import { copiesOf, deleteCopy, saveCopy } from "./deckCopies.js";
import { sanitizeText } from "./httpUrl.js";
import { airtableAction, isAirtableAction } from "./kitAirtable.js";
import {
  addLogoComment,
  listLogoSelection,
  saveLogoFeedback,
} from "./logoSelection.js";
import { designMdOf } from "./mcpBrandTools.js";
import { getDb, schema } from "./orm.js";
import { parseJsonBody } from "./parseBody.js";
import { isPrintAction, printAction } from "./printOrders.js";
import { boardForKit, clientKitOf } from "./publicGuide.js";
import { readBoard } from "./socialClient.js";
import { packsOfBoards } from "./socialPacks.js";
import { profileFor, zernioKey } from "./socialPosts.js";

/**
 * A brand shared with its clients: the client area's own side
 * (db/patches/072_client_brands.sql). The admin's side is brandSharing.ts.
 *
 * Served from api/collections with the rest of the portal. Every read and
 * write names a kit, and is refused unless that kit is shared with the
 * signed-in client. The admin may read all of it, to see what a client sees.
 *
 *   GET ?portal=home                      the brands, decks and recipes open to them
 *   GET ?portal=brand&kit=                the guide's kit
 *                &board= | &collection=1 | &design=1 | &files=1 | &stationery=1
 *                &social=1   the key to its Social posts desk
 *                | &copies=1   the words clients put in its designs (deckCopies.ts)
 *   GET ?portal=deck&id=                  a deck's board, its slides only
 *   POST { action: "portal.stationerySave" | "portal.stationeryDelete" |
 *          "portal.move" | "portal.made" }  the brand's files (brandBoard.ts)
 *   POST { action: "portal.copySave" | "portal.copyDelete" }  (deckCopies.ts)
 */

type Sql = ReturnType<typeof getSql>;

interface Session {
  email: string;
  role: string;
  userId: string;
}

const refuse = (status: number, error: string): Answer => ({
  body: { error },
  status,
});

const NOT_SHARED = refuse(403, "That brand isn't shared with you");

const text = (value: unknown): string =>
  typeof value === "string" ? value : "";

const logoAction = async (
  sqlOf: Sql,
  db: Db,
  user: Session,
  body: Record<string, unknown>
): Promise<Answer> => {
  const kitId = text(body.kitId);
  if (!(await mayOpen(db, user, kitId))) {
    return NOT_SHARED;
  }
  const act =
    body.action === "portal.logoComment" ? addLogoComment : saveLogoFeedback;
  return await act(sqlOf, kitId, user, body);
};

/** A share of the kit, or of the brand it is a sub-brand of. */
const sharedWith = (userId: string) =>
  and(
    eq(brandMembers.userId, userId),
    or(
      eq(brandMembers.kitId, schema.brandKits.id),
      eq(brandMembers.kitId, schema.brandKits.parentId)
    )
  );

/** Whether this kit is open to whoever is signed in. */
const mayOpen = async (
  db: Db,
  user: Session,
  kitId: string
): Promise<boolean> => {
  if (!UUID.test(kitId)) {
    return false;
  }
  if (user.role === "admin") {
    return true;
  }
  const rows = await db
    .select({ id: schema.brandKits.id })
    .from(schema.brandKits)
    .innerJoin(brandMembers, sharedWith(user.userId))
    .where(eq(schema.brandKits.id, kitId))
    .limit(1);
  return rows.length > 0;
};

/** Whether this kit is open to whoever is signed in (for other endpoints). */
export const mayOpenKit = (user: Session, kitId: string): Promise<boolean> =>
  mayOpen(getDb(), user, kitId);

/** What is open to them. `kitId` is the one brand an admin looks at. */
const homeFor = async (
  db: Db,
  user: Session,
  kitId: string
): Promise<ClientHome> => {
  const { brandKits } = schema;
  const columns = {
    id: brandKits.id,
    name: brandKits.name,
    parentId: brandKits.parentId,
  };
  // The admin looks at one brand, and sees the brands around it (the brand
  // it is part of, and that one's sub-brands) as that brand's clients do.
  const shown =
    user.role === "admin"
      ? db
          .select({
            ...columns,
            memberOf: sql<string | null>`null`,
            tools: sql<unknown>`null`,
          })
          .from(brandKits)
          .where(UUID.test(kitId) ? undefined : sql`false`)
      : db
          .select({
            ...columns,
            memberOf: brandMembers.kitId,
            tools: brandMembers.tools,
          })
          .from(brandKits)
          .innerJoin(brandMembers, sharedWith(user.userId));
  const [kits, decks, recipes, lists] = await Promise.all([
    shown,
    db
      .select({
        boardId: brandDecks.boardId,
        frameId: brandDecks.frameId,
        id: brandDecks.id,
        kind: brandDecks.kind,
        kitId: brandDecks.kitId,
        name: brandDecks.name,
        pairedDeckId: brandDecks.pairedDeckId,
      })
      .from(brandDecks)
      .orderBy(asc(brandDecks.createdAt)),
    db
      .select({ id: recipeMembers.recipeId })
      .from(recipeMembers)
      .where(eq(recipeMembers.userId, user.userId)),
    db.select().from(brandClientTools),
  ]);
  const listOf = new Map(lists.map((list) => [list.kitId, list.tools]));
  const open = user.role === "admin" ? familyOf(kits, kitId) : kits;
  return {
    brands: brandsInOrder(open).map(({ memberOf, tools, ...kit }) => {
      // Use this for ordering only; never expose membership details to clients.
      void memberOf;
      return {
        ...kit,
        decks: decks
          .filter((deck) => deck.kitId === kit.id)
          .map(({ boardId, frameId, id, kind, name, pairedDeckId }) => ({
            // Match this editable canvas frame to its static kit deliverable.
            boardId,
            frameId,
            id,
            kind: deckKindOf(kind),
            name,
            ...(pairedDeckId ? { pairedDeckId } : {}),
          })),
        // Their own list, else the brand's, else the list of the brand it is a
        // sub-brand of. The admin sees what a client without a list sees.
        tools: toolsFor(
          tools,
          listOf.get(kit.id) ?? listOf.get(kit.parentId ?? "")
        ),
      };
    }),
    recipes: recipes.length,
  };
};

/** The social packs made from the brand's posts' boards and its designs'. */
const packsOf = async (sqlOf: Sql, db: Db, kitId: string, posts: string[]) => {
  const decks = await db
    .select({ boardId: brandDecks.boardId })
    .from(brandDecks)
    .where(eq(brandDecks.kitId, kitId));
  const boards = new Set([...posts, ...decks.map((deck) => deck.boardId)]);
  return await packsOfBoards(sqlOf, [...boards]);
};

const stationeryOf = async (db: Db, kitId: string): Promise<Stationery[]> => {
  const rows = await db
    .select({ maker: schema.users.role, row: brandStationery })
    .from(brandStationery)
    .leftJoin(schema.users, eq(schema.users.id, brandStationery.createdBy))
    .where(eq(brandStationery.kitId, kitId))
    .orderBy(desc(brandStationery.updatedAt));
  return rows.map(({ maker, row }) => {
    const kind = row.kind as StationeryKind;
    return {
      design: maker === "admin",
      id: row.id,
      kind,
      name: row.name,
      sides: cleanSides(kind, row.sides),
      updatedAt: row.updatedAt.toISOString(),
    };
  });
};

/** The kit's linked collection, for the guide's Imagery. */
const imageryOf = async (sqlOf: Sql, collectionId: string | null) => {
  if (!collectionId) {
    return refuse(404, "This brand has no imagery collection");
  }
  const rows = (await sqlOf`
    SELECT id, url, kind, width, height, title, alt, sort_order, created_at
    FROM collection_items WHERE collection_id = ${collectionId}
    ORDER BY sort_order, created_at
  `) as CollectionItemRow[];
  return {
    body: { id: collectionId, items: rows.map(rowToItemDto) },
    status: 200,
  };
};

/**
 * The key to the brand's Social posts desk (socialClient.ts), for someone
 * the brand is shared with: the same one its private link carries, so the
 * client area edits and posts exactly as that link does. Null when posting
 * is not set up, and the section then only shows the posts.
 */
const socialTokenOf = async (db: Db, kitId: string): Promise<string | null> => {
  if (!zernioKey()) {
    return null;
  }
  try {
    return (await profileFor(db, kitId))?.connectToken ?? null;
  } catch (e) {
    console.error("[client social link]", e);
    return null;
  }
};

const brandPart = async (
  sqlOf: Sql,
  db: Db,
  user: Session,
  query: VercelRequest["query"]
): Promise<Answer> => {
  const kitId = text(query.kit);
  if (!(await mayOpen(db, user, kitId))) {
    return NOT_SHARED;
  }
  if (query.stationery === "1") {
    return { body: await stationeryOf(db, kitId), status: 200 };
  }
  if (query.copies === "1") {
    return { body: await copiesOf(db, kitId), status: 200 };
  }
  if (query.social === "1") {
    return { body: { token: await socialTokenOf(db, kitId) }, status: 200 };
  }
  const found = await loadKit(sqlOf, kitId);
  if (!found) {
    return refuse(404, "That brand wasn't found");
  }
  const kit = clientKitOf(found);
  if (query.logos === "1") {
    return {
      // The page a client sees: the admin's preview of it adds the totals.
      body: await listLogoSelection(sqlOf, kitId, user.userId, {
        includeInactive: false,
        liveUrls: found.resolvedDoc.logos.map((logo) => logo.url),
        totals: user.role === "admin",
      }),
      status: 200,
    };
  }
  if (query.files === "1") {
    const collectionId = kit.doc.libraryCollectionId;
    return { body: await filesOf(db, kitId, collectionId), status: 200 };
  }
  if (query.collection === "1") {
    return await imageryOf(sqlOf, kit.doc.libraryCollectionId);
  }
  if (query.packs === "1") {
    const posts = kit.doc.socialPosts.map((post) => post.boardId);
    return { body: await packsOf(sqlOf, db, kitId, posts), status: 200 };
  }
  if (query.design === "1") {
    return { body: { markdown: designMdOf(kit) }, status: 200 };
  }
  if (typeof query.board === "string") {
    const board = await boardForKit(sqlOf, kit, query.board);
    return board
      ? { body: board, status: 200 }
      : refuse(404, "That isn't in this guide");
  }
  return { body: kit, status: 200 };
};

/**
 * A deck's board: its frames and what sits on them. Anything beside them on
 * the board is the studio's work in progress, and stays there.
 */
const deckBoard = async (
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
const ensureDeliverableDeck = async (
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

const saveStationery = async (
  db: Db,
  user: Session,
  body: Record<string, unknown>
): Promise<Answer> => {
  const kitId = text(body.kitId);
  if (!(await mayOpen(db, user, kitId))) {
    return NOT_SHARED;
  }
  const { kind } = body;
  const name = sanitizeText(text(body.name)).slice(0, MAX_STATIONERY_NAME);
  if (!isStationeryKind(kind)) {
    return refuse(400, "Is it a business card or a letterhead?");
  }
  if (!name) {
    return refuse(400, "Give it a name first");
  }
  const kept = await sidesToSave(db, user, body, { kind, kitId });
  if (!("sides" in kept)) {
    return kept;
  }
  const { sides } = kept;
  const id = text(body.id);
  if (!id) {
    const [made] = await db
      .insert(brandStationery)
      .values({ createdBy: user.userId, kind, kitId, name, sides })
      .returning({ id: brandStationery.id });
    return { body: { id: made?.id }, status: 201 };
  }
  const saved = UUID.test(id)
    ? await db
        .update(brandStationery)
        .set({ name, sides, updatedAt: sql`now()` })
        .where(
          and(
            eq(brandStationery.id, id),
            eq(brandStationery.kitId, kitId),
            eq(brandStationery.kind, kind)
          )
        )
        .returning({ id: brandStationery.id })
    : [];
  return saved.length > 0
    ? { body: { id }, status: 200 }
    : refuse(404, "That one was deleted. Save it as a new one.");
};

const deleteStationery = async (
  db: Db,
  user: Session,
  body: Record<string, unknown>
): Promise<Answer> => {
  const [kitId, id] = [text(body.kitId), text(body.id)];
  if (!(await mayOpen(db, user, kitId))) {
    return NOT_SHARED;
  }
  if (!UUID.test(id)) {
    return refuse(400, "Which one?");
  }
  if (user.role !== "admin") {
    const all = await stationeryOf(db, kitId);
    if (all.some((one) => one.id === id && one.design)) {
      return refuse(403, "That is the design itself. It stays.");
    }
  }
  await db
    .delete(brandStationery)
    .where(and(eq(brandStationery.id, id), eq(brandStationery.kitId, kitId)));
  return { body: null, status: 204 };
};

/** Drizzle wraps the driver's error, so the code is one level down. */
export const isMissingTable = (err: unknown): boolean => {
  const { cause, code } = (err ?? {}) as {
    cause?: { code?: string };
    code?: string;
  };
  return code === "42P01" || cause?.code === "42P01";
};

/** The client area's reads, for a client or the admin previewing a brand. */
const answerGet = async (
  sqlOf: Sql,
  db: Db,
  user: Session,
  req: VercelRequest
): Promise<Answer | null> => {
  switch (req.query.portal) {
    case "home":
      return {
        body: await homeFor(db, user, text(req.query.kit)),
        status: 200,
      };
    case "brand":
      return await brandPart(sqlOf, db, user, req.query);
    case "deck":
      return await deckBoard(sqlOf, db, user, text(req.query.id));
    case "brand-comments": {
      return await deliverableComments(sqlOf, db, user, text(req.query.kit));
    }
    // The admin previewing a brand sees its clients' recipes; a client's
    // own list is the portal's (clientPortal.ts).
    case "recipes":
      return user.role === "admin"
        ? { body: await listBrandRecipes(text(req.query.kit)), status: 200 }
        : null;
    default:
      return null;
  }
};

const deliverableComments = async (
  sqlOf: Sql,
  db: Db,
  user: Session,
  kitId: string
): Promise<Answer> => {
  if (!(await mayOpen(db, user, kitId))) {
    return NOT_SHARED;
  }
  return {
    body: await listKitComments(
      sqlOf,
      kitId,
      "deliverable",
      [],
      user.role === "admin" ? null : user.userId
    ),
    status: 200,
  };
};

const addDeliverableComment = async (
  sqlOf: Sql,
  db: Db,
  user: Session,
  body: Record<string, unknown>
): Promise<Answer> => {
  const kitId = text(body.kitId);
  if (!(await mayOpen(db, user, kitId))) {
    return NOT_SHARED;
  }
  if (user.role === "admin") {
    return refuse(403, "Only the client can start a deliverable comment");
  }
  return await kitCommentAction(
    sqlOf,
    kitId,
    {
      anchor: body.anchor,
      body: body.body,
      comment: "add",
      section: "deliverable",
    },
    user.email,
    user.userId
  );
};

const answerFor = async (
  sqlOf: Sql,
  user: Session,
  req: VercelRequest
): Promise<Answer | null> => {
  const db = getDb();
  if (req.method === "GET") {
    return await answerGet(sqlOf, db, user, req);
  }
  const body = req.method === "POST" ? parseJsonBody(req.body) : {};
  if (
    body.action === "portal.logoFeedback" ||
    body.action === "portal.logoComment"
  ) {
    return await logoAction(sqlOf, db, user, body);
  }
  if (body.action === "portal.brandComment") {
    return await addDeliverableComment(sqlOf, db, user, body);
  }
  if (body.action === "portal.stationerySave") {
    return await saveStationery(db, user, body);
  }
  if (body.action === "portal.stationeryDelete") {
    return await deleteStationery(db, user, body);
  }
  if (
    body.action === "portal.copySave" ||
    body.action === "portal.copyDelete"
  ) {
    const kitId = text(body.kitId);
    if (!(await mayOpen(db, user, kitId))) {
      return NOT_SHARED;
    }
    return body.action === "portal.copySave"
      ? await saveCopy(sqlOf, db, user.userId, kitId, body)
      : await deleteCopy(db, kitId, body);
  }
  if (body.action === "portal.deliverableDeck") {
    return await ensureDeliverableDeck(sqlOf, db, user, body);
  }
  if (body.action === "portal.move" || body.action === "portal.made") {
    const kitId = text(body.kitId);
    if (!(await mayOpen(db, user, kitId))) {
      return NOT_SHARED;
    }
    const act = body.action === "portal.move" ? moveFiles : addMadePicture;
    return await act(sqlOf, db, user.userId, kitId, body);
  }
  return null;
};

/** A request about a shared brand, answered; null when it is another kind. */
export const clientBrandRequest = async (
  sqlOf: Sql,
  user: Session,
  req: VercelRequest
): Promise<Answer | null> => {
  try {
    // Print files and orders (printOrders.ts).
    const body = req.method === "POST" ? parseJsonBody(req.body) : null;
    // A brand's Airtable table (kitAirtable.ts).
    if (body && isAirtableAction(body)) {
      const db = getDb();
      return await airtableAction(sqlOf, user, body, (kitId) =>
        mayOpen(db, user, kitId)
      );
    }
    if (body && isPrintAction(body)) {
      const db = getDb();
      return await printAction(
        sqlOf,
        user,
        body,
        (kitId) => mayOpen(db, user, kitId),
        originOf(req)
      );
    }
    return await answerFor(sqlOf, user, req);
  } catch (err) {
    if (isMissingTable(err)) {
      return refuse(503, "The client area needs this site's database migrated");
    }
    throw err;
  }
};
