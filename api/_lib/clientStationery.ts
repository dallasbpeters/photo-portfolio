import { and, eq } from "drizzle-orm";
import {
  blankSides,
  cleanSides,
  type StationeryKind,
  withContent,
} from "../../config/clientBrand.js";
import { brandStationery } from "../../db/clientBrandsSchema.js";
import type { Answer } from "./clientPortal.js";
import { type Db, UUID } from "./clientRecipeStore.js";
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
