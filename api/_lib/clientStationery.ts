import { and, desc, eq, sql } from "drizzle-orm";
import {
  blankSides,
  cleanSides,
  isStationeryKind,
  MAX_STATIONERY_NAME,
  type Stationery,
  type StationeryKind,
  withContent,
} from "../../config/clientBrand.js";
import { brandStationery } from "../../db/clientBrandsSchema.js";
import type { Answer } from "./clientPortal.js";
import { type Db, UUID } from "./clientRecipeStore.js";
import { sanitizeText } from "./httpUrl.js";
import { schema } from "./orm.js";

/**
 * Which sides of a client's business card or letterhead get saved
 * (clientBrands.ts saves them): the studio's design keeps its look, and a
 * client's copy keeps only their words.
 */

const refuse = (status: number, error: string): Answer => ({
  body: { error },
  status,
});

const text = (value: unknown): string =>
  typeof value === "string" ? value : "";

/** One card or letterhead, and whether it is the studio's own design. */
const stationeryById = async (
  db: Db,
  kitId: string,
  kind: StationeryKind,
  id: string
): Promise<{ design: boolean; sides: unknown } | null> => {
  if (!UUID.test(id)) {
    return null;
  }
  const [found] = await db
    .select({ maker: schema.users.role, sides: brandStationery.sides })
    .from(brandStationery)
    .leftJoin(schema.users, eq(schema.users.id, brandStationery.createdBy))
    .where(
      and(
        eq(brandStationery.id, id),
        eq(brandStationery.kitId, kitId),
        eq(brandStationery.kind, kind)
      )
    )
    .limit(1);
  return found ? { design: found.maker === "admin", sides: found.sides } : null;
};

/**
 * The sides to keep. The admin's as they sent them. A client's are what was
 * there (or the design they started from) with their words in it: whatever
 * else they sent is left out, so the look stays the studio's.
 */
export const sidesToSave = async (
  db: Db,
  user: { role: string },
  body: Record<string, unknown>,
  { kind, kitId }: { kind: StationeryKind; kitId: string }
): Promise<Answer | { sides: Record<string, unknown> }> => {
  if (user.role === "admin") {
    return { sides: cleanSides(kind, body.sides) };
  }
  const id = text(body.id);
  const from = id || text(body.from);
  const start = from ? await stationeryById(db, kitId, kind, from) : null;
  if (from && !start) {
    return refuse(404, "That one was deleted. Start again from another.");
  }
  if (id && start?.design) {
    return refuse(403, "That is the design itself. Save your own copy of it.");
  }
  return {
    sides: withContent(
      kind,
      start ? start.sides : blankSides(kind),
      body.sides
    ),
  };
};

/** The kit's cards and letterheads, newest first. */
export const stationeryOf = async (
  db: Db,
  kitId: string
): Promise<Stationery[]> => {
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

/**
 * Saves one, new or changed. The caller (clientBrands.ts) has already checked
 * that the kit is shared with this user; so has it for deleteStationery.
 */
export const saveStationery = async (
  db: Db,
  user: { role: string; userId: string },
  body: Record<string, unknown>
): Promise<Answer> => {
  const kitId = text(body.kitId);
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

export const deleteStationery = async (
  db: Db,
  user: { role: string; userId: string },
  body: Record<string, unknown>
): Promise<Answer> => {
  const [kitId, id] = [text(body.kitId), text(body.id)];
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
