"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { oauthToken } from "@/db/schema";
import { requireUser } from "@/lib/auth";

/** Disconnects one app (a Claude) from the signed-in person's account. */
export async function disconnectApp(
  clientId: string
): Promise<{ error: string | null }> {
  try {
    const me = await requireUser();
    await db()
      .delete(oauthToken)
      .where(
        and(eq(oauthToken.userId, me.id), eq(oauthToken.clientId, clientId))
      );
    revalidatePath("/integrations");
    return { error: null };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "That didn't work." };
  }
}
