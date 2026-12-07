import { count, desc, eq } from "drizzle-orm";
import { AdminUsers, type Person } from "@/components/AdminUsers";
import { db } from "@/db";
import { draft, user } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";

/** Everyone with an account, for an admin to manage. */
export default async function AdminPage() {
  const me = await requireAdmin();
  const rows = await db()
    .select({
      banned: user.banned,
      createdAt: user.createdAt,
      drafts: count(draft.id),
      email: user.email,
      id: user.id,
      name: user.name,
      role: user.role,
    })
    .from(user)
    .leftJoin(draft, eq(draft.userId, user.id))
    .groupBy(user.id)
    .orderBy(desc(user.createdAt));
  const people: Person[] = rows.map((r) => ({
    ...r,
    banned: r.banned === true,
    createdAt: r.createdAt.toISOString(),
    role: r.role === "admin" ? "admin" : "user",
  }));
  return <AdminUsers meId={me.id} people={people} />;
}
