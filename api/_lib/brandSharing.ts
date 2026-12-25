import { and, asc, eq, isNull } from "drizzle-orm";
import {
  type BrandSharing,
  cleanTools,
  deckKindOf,
  MAX_DECK_NAME,
} from "../../config/clientBrand.js";
import {
  brandClientTools,
  brandDecks,
  brandMembers,
} from "../../db/clientBrandsSchema.js";
import { inviteClient } from "./clientAuth.js";
import { isMissingTable } from "./clientBrands.js";
import type { Answer } from "./clientPortal.js";
import { type Db, UUID } from "./clientRecipeStore.js";
import { sanitizeText } from "./httpUrl.js";
import { getDb, schema } from "./orm.js";

/**
 * The admin's side of a brand shared with its clients: who it is shared with,
 * and which boards are its slide decks (clientBrands.ts is the client's side).
 *
 *   GET  /api/brand-kits/<id>?part=clients   { clients, decks }
 *   POST /api/brand-kits/<id>?part=clients
 *        { action: "share", email } | { action: "unshare", userId }
 *        { action: "setTools", userId, tools }   tools: null for the brand's
 *        { action: "setBrandTools", tools }      tools: null for all
 *        { action: "addDeck", boardId, name, kind } | { action: "removeDeck", deckId }
 *
 * Every change is a POST, never a DELETE: DELETE on this address deletes the
 * whole kit, and a server a version behind would do that.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const refuse = (status: number, error: string): Answer => ({
  body: { error },
  status,
});

const sharingOf = async (db: Db, kitId: string): Promise<BrandSharing> => {
  const [clients, decks, shared] = await Promise.all([
    db
      .select({
        email: schema.users.email,
        tools: brandMembers.tools,
        userId: schema.users.id,
      })
      .from(brandMembers)
      .innerJoin(schema.users, eq(schema.users.id, brandMembers.userId))
      .where(eq(brandMembers.kitId, kitId))
      .orderBy(asc(schema.users.email)),
    db
      .select({
        boardId: brandDecks.boardId,
        frameId: brandDecks.frameId,
        id: brandDecks.id,
        kind: brandDecks.kind,
        name: brandDecks.name,
        pairedDeckId: brandDecks.pairedDeckId,
      })
      .from(brandDecks)
      .where(eq(brandDecks.kitId, kitId))
      .orderBy(asc(brandDecks.createdAt)),
    db
      .select({ tools: brandClientTools.tools })
      .from(brandClientTools)
      .where(eq(brandClientTools.kitId, kitId))
      .limit(1),
  ]);
  return {
    clients: clients.map((client) => ({
      ...client,
      tools: cleanTools(client.tools),
    })),
    decks: decks.map((deck) => ({ ...deck, kind: deckKindOf(deck.kind) })),
    tools: cleanTools(shared[0]?.tools),
  };
};

const share = async (
  db: Db,
  kitId: string,
  raw: unknown,
  origin: string
): Promise<Answer> => {
  const email = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!EMAIL.test(email)) {
    return refuse(400, "Enter an email address");
  }
  // A new address becomes a member with no password; an existing one keeps
  // its role, so sharing never promotes or demotes anyone.
  const [user] = await db
    .insert(schema.users)
    .values({ email, role: "member" })
    .onConflictDoUpdate({ set: { email }, target: schema.users.email })
    .returning({ id: schema.users.id, role: schema.users.role });
  if (!user) {
    return refuse(500, "Could not add that person");
  }
  if (user.role === "admin") {
    return refuse(400, "That's an admin: they see every brand already.");
  }
  const added = await db
    .insert(brandMembers)
    .values({ kitId, userId: user.id })
    .onConflictDoNothing()
    .returning({ userId: brandMembers.userId });
  const emailed =
    added.length > 0 ? await inviteClient(origin, email, { kitId }) : undefined;
  return {
    body: { ...(await sharingOf(db, kitId)), ...(emailed ? { emailed } : {}) },
    status: 200,
  };
};

const addDeck = async (
  db: Db,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const { boardId } = body;
  const [board] =
    typeof boardId === "string" && UUID.test(boardId)
      ? await db
          .select({ id: schema.boards.id, title: schema.boards.title })
          .from(schema.boards)
          .where(eq(schema.boards.id, boardId))
          .limit(1)
      : [];
  if (!board) {
    return refuse(404, "Pick a board first");
  }
  const askedFrameId = typeof body.frameId === "string" ? body.frameId : "";
  if (askedFrameId && !UUID.test(askedFrameId)) {
    return refuse(400, "Choose a frame on that canvas");
  }
  const frameId = askedFrameId || null;
  if (frameId) {
    const [frame] = await db
      .select({ id: schema.boardItems.id })
      .from(schema.boardItems)
      .where(
        and(
          eq(schema.boardItems.id, frameId),
          eq(schema.boardItems.boardId, board.id),
          eq(schema.boardItems.kind, "frame")
        )
      )
      .limit(1);
    if (!frame) {
      return refuse(404, "Choose a frame on that canvas");
    }
  }
  const asked = typeof body.name === "string" ? sanitizeText(body.name) : "";
  const name = (asked || board.title).slice(0, MAX_DECK_NAME);
  // Slides, unless it is the design of a card or a letterhead.
  const kind = deckKindOf(body.kind);
  const [existing] = await db
    .select({ id: brandDecks.id })
    .from(brandDecks)
    .where(
      and(
        eq(brandDecks.kitId, kitId),
        eq(brandDecks.boardId, board.id),
        frameId ? eq(brandDecks.frameId, frameId) : isNull(brandDecks.frameId)
      )
    )
    .limit(1);
  if (existing) {
    await db
      .update(brandDecks)
      .set({ kind, name })
      .where(eq(brandDecks.id, existing.id));
  } else {
    await db.insert(brandDecks).values({
      boardId: board.id,
      frameId,
      kind,
      kitId,
      name,
    });
  }
  return { body: await sharingOf(db, kitId), status: 200 };
};

const pairCard = async (
  db: Db,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const frontId = typeof body.frontId === "string" ? body.frontId : "";
  const backId = typeof body.backId === "string" ? body.backId : "";
  if (!UUID.test(frontId) || (backId && !UUID.test(backId))) {
    return refuse(400, "Pick a card front and back");
  }
  if (frontId === backId) {
    return refuse(400, "A card cannot be its own back");
  }
  const fronts = await db
    .select({ frameId: brandDecks.frameId, id: brandDecks.id })
    .from(brandDecks)
    .where(
      and(
        eq(brandDecks.id, frontId),
        eq(brandDecks.kitId, kitId),
        eq(brandDecks.kind, "card")
      )
    )
    .limit(1);
  const backs = backId
    ? await db
        .select({ id: brandDecks.id, pairedDeckId: brandDecks.pairedDeckId })
        .from(brandDecks)
        .where(
          and(
            eq(brandDecks.id, backId),
            eq(brandDecks.kitId, kitId),
            eq(brandDecks.kind, "card")
          )
        )
        .limit(1)
    : [];
  if (!fronts.length || (backId && !backs.length)) {
    return refuse(404, "Choose cards from this brand");
  }
  if (backId && backs[0]?.pairedDeckId) {
    return refuse(409, "Choose a card that is not already paired as a front");
  }
  if (backId) {
    const frontIsAlreadyABack = await db
      .select({ id: brandDecks.id })
      .from(brandDecks)
      .where(
        and(eq(brandDecks.kitId, kitId), eq(brandDecks.pairedDeckId, frontId))
      )
      .limit(1);
    if (frontIsAlreadyABack.length) {
      return refuse(
        409,
        "Remove this card from its current pair before pairing it"
      );
    }
  }
  if (backId) {
    await db
      .update(brandDecks)
      .set({ pairedDeckId: null })
      .where(
        and(eq(brandDecks.kitId, kitId), eq(brandDecks.pairedDeckId, backId))
      );
  }
  await db
    .update(brandDecks)
    .set({ pairedDeckId: backId || null })
    .where(and(eq(brandDecks.id, frontId), eq(brandDecks.kitId, kitId)));
  return { body: await sharingOf(db, kitId), status: 200 };
};

const setDeckBoard = async (
  db: Db,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const [deckId, boardId] = [
    typeof body.deckId === "string" ? body.deckId : "",
    typeof body.boardId === "string" ? body.boardId : "",
  ];
  if (!(UUID.test(deckId) && UUID.test(boardId))) {
    return refuse(400, "Choose a canvas for this design");
  }
  const [deck] = await db
    .select({ frameId: brandDecks.frameId, id: brandDecks.id })
    .from(brandDecks)
    .where(and(eq(brandDecks.id, deckId), eq(brandDecks.kitId, kitId)))
    .limit(1);
  const [board] = await db
    .select({ id: schema.boards.id })
    .from(schema.boards)
    .where(eq(schema.boards.id, boardId))
    .limit(1);
  if (!(deck && board)) {
    return refuse(404, "That design or canvas no longer exists");
  }
  if (deck.frameId) {
    return refuse(409, "Choose a frame for this design from the canvas");
  }
  const [taken] = await db
    .select({ id: brandDecks.id })
    .from(brandDecks)
    .where(and(eq(brandDecks.kitId, kitId), eq(brandDecks.boardId, boardId)))
    .limit(1);
  if (taken && taken.id !== deckId) {
    return refuse(409, "That canvas already has a client design");
  }
  await db
    .update(brandDecks)
    .set({ boardId })
    .where(and(eq(brandDecks.id, deckId), eq(brandDecks.kitId, kitId)));
  return { body: await sharingOf(db, kitId), status: 200 };
};

/** A canvas design's name on the client page; its type stays. */
const renameDeck = async (
  db: Db,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const deckId = typeof body.deckId === "string" ? body.deckId : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!UUID.test(deckId)) {
    return refuse(400, "Pick a design to rename");
  }
  if (!name) {
    return refuse(400, "Give it a name");
  }
  const renamed = await db
    .update(brandDecks)
    .set({ name: name.slice(0, MAX_DECK_NAME) })
    .where(and(eq(brandDecks.id, deckId), eq(brandDecks.kitId, kitId)))
    .returning({ id: brandDecks.id });
  if (!renamed.length) {
    return refuse(404, "That design no longer exists");
  }
  return { body: await sharingOf(db, kitId), status: 200 };
};

const change = async (
  db: Db,
  kitId: string,
  body: Record<string, unknown>,
  origin: string
): Promise<Answer> => {
  if (body.action === "share") {
    return await share(db, kitId, body.email, origin);
  }
  if (body.action === "addDeck") {
    return await addDeck(db, kitId, body);
  }
  if (body.action === "pairCard") {
    return await pairCard(db, kitId, body);
  }
  if (body.action === "setDeckBoard") {
    return await setDeckBoard(db, kitId, body);
  }
  if (body.action === "renameDeck") {
    return await renameDeck(db, kitId, body);
  }
  const { deckId, userId } = body;
  if (
    body.action === "unshare" &&
    typeof userId === "string" &&
    UUID.test(userId)
  ) {
    await db
      .delete(brandMembers)
      .where(
        and(eq(brandMembers.kitId, kitId), eq(brandMembers.userId, userId))
      );
    return { body: await sharingOf(db, kitId), status: 200 };
  }
  if (
    body.action === "setTools" &&
    typeof userId === "string" &&
    UUID.test(userId)
  ) {
    await db
      .update(brandMembers)
      .set({ tools: cleanTools(body.tools) })
      .where(
        and(eq(brandMembers.kitId, kitId), eq(brandMembers.userId, userId))
      );
    return { body: await sharingOf(db, kitId), status: 200 };
  }
  if (body.action === "setBrandTools") {
    const tools = cleanTools(body.tools);
    await db
      .insert(brandClientTools)
      .values({ kitId, tools })
      .onConflictDoUpdate({ set: { tools }, target: brandClientTools.kitId });
    return { body: await sharingOf(db, kitId), status: 200 };
  }
  if (
    body.action === "removeDeck" &&
    typeof deckId === "string" &&
    UUID.test(deckId)
  ) {
    // Only the link to the board: the board itself stays.
    await db
      .delete(brandDecks)
      .where(and(eq(brandDecks.kitId, kitId), eq(brandDecks.id, deckId)));
    return { body: await sharingOf(db, kitId), status: 200 };
  }
  return refuse(400, "Unknown sharing action");
};

/** The admin's requests for one brand's clients and decks. */
export const brandSharingRequest = async (
  kitId: string,
  method: string | undefined,
  body: Record<string, unknown>,
  origin: string
): Promise<Answer> => {
  if (!UUID.test(kitId)) {
    return refuse(404, "Brand kit not found");
  }
  const db = getDb();
  try {
    if (method === "GET") {
      return { body: await sharingOf(db, kitId), status: 200 };
    }
    if (method === "POST") {
      return await change(db, kitId, body, origin);
    }
    return refuse(405, "Method not allowed");
  } catch (err) {
    if (isMissingTable(err)) {
      return refuse(503, "Sharing a brand needs this site's database migrated");
    }
    throw err;
  }
};
