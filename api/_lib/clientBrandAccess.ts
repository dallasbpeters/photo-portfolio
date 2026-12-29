import { and, eq, or } from "drizzle-orm";
import { brandMembers } from "../../db/clientBrandsSchema.js";
import type { Answer } from "./clientPortal.js";
import { type Db, UUID } from "./clientRecipeStore.js";
import type { getSql } from "./db.js";
import { schema } from "./orm.js";

/**
 * Who may open a shared brand (clientBrands.ts), and the answers every part of
 * the client area gives when they may not.
 */

export type Sql = ReturnType<typeof getSql>;

export interface Session {
  email: string;
  role: string;
  userId: string;
}

export const refuse = (status: number, error: string): Answer => ({
  body: { error },
  status,
});

export const NOT_SHARED = refuse(403, "That brand isn't shared with you");

export const text = (value: unknown): string =>
  typeof value === "string" ? value : "";

/** A share of the kit, or of the brand it is a sub-brand of. */
export const sharedWith = (userId: string) =>
  and(
    eq(brandMembers.userId, userId),
    or(
      eq(brandMembers.kitId, schema.brandKits.id),
      eq(brandMembers.kitId, schema.brandKits.parentId)
    )
  );

/** Whether this kit is open to whoever is signed in. */
export const mayOpen = async (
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
