"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { draft, profile, user } from "@/db/schema";
import type { Draft, DraftStatus, Profile } from "@/drafts/types";
import { requireUser } from "@/lib/auth";
import { toDraft } from "@/lib/data";

/**
 * Every change the screens make, each checked against the signed-in
 * person: a draft or profile is only ever theirs. Inputs are cut to size
 * here, whatever the browser sent.
 */

const MAX_TEXT = 6000;
const MAX_TITLE = 300;
const MAX_LIST = 50;
const STATUSES: DraftStatus[] = ["draft", "in-review", "posted"];

const words = (value: unknown, max: number) =>
  typeof value === "string" ? value.slice(0, max) : "";

const list = (value: unknown) =>
  (Array.isArray(value) ? value : [])
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim().slice(0, 80))
    .slice(0, MAX_LIST);

const newId = () => crypto.randomUUID();

export interface DraftInput {
  angle: string;
  id?: string;
  status?: DraftStatus;
  storyId: string;
  storyTitle: string;
  text: string;
}

/** Saves a draft (a new one without an id) and returns it as stored. */
export async function saveDraft(input: DraftInput): Promise<Draft> {
  const me = await requireUser();
  const status = STATUSES.includes(input.status ?? "draft")
    ? (input.status ?? "draft")
    : "draft";
  const values = {
    angle: words(input.angle, 40) || "seen",
    postedAt: status === "posted" ? new Date() : null,
    status,
    storyId: words(input.storyId, 200),
    storyTitle: words(input.storyTitle, MAX_TITLE),
    text: words(input.text, MAX_TEXT),
    updatedAt: new Date(),
  };
  if (input.id) {
    const [row] = await db()
      .update(draft)
      .set(values)
      .where(and(eq(draft.id, input.id), eq(draft.userId, me.id)))
      .returning();
    if (!row) {
      throw new Error("That draft isn't yours, or is gone.");
    }
    revalidatePath("/", "layout");
    return toDraft(row);
  }
  const [row] = await db()
    .insert(draft)
    .values({ ...values, id: newId(), userId: me.id })
    .returning();
  revalidatePath("/", "layout");
  if (!row) {
    throw new Error("The draft could not be saved.");
  }
  return toDraft(row);
}

export async function deleteDraft(id: string): Promise<void> {
  const me = await requireUser();
  await db()
    .delete(draft)
    .where(and(eq(draft.id, id), eq(draft.userId, me.id)));
  revalidatePath("/", "layout");
}

export async function saveProfile(patch: Partial<Profile>): Promise<void> {
  const me = await requireUser();
  if (typeof patch.name === "string" && patch.name.trim()) {
    await db()
      .update(user)
      .set({ name: patch.name.trim().slice(0, 120), updatedAt: new Date() })
      .where(eq(user.id, me.id));
  }
  const values = {
    ...(patch.delivery
      ? {
          delivery: ["email", "slack", "app"].includes(patch.delivery)
            ? patch.delivery
            : "email",
        }
      : {}),
    ...(patch.deliveryTime
      ? { deliveryTime: words(patch.deliveryTime, 5) }
      : {}),
    ...(patch.never ? { never: list(patch.never) } : {}),
    ...(patch.role === undefined ? {} : { role: words(patch.role, 120) }),
    ...(patch.topics ? { topics: list(patch.topics) } : {}),
    ...(patch.voiceSamples === undefined
      ? {}
      : { voiceSamples: words(patch.voiceSamples, 20_000) }),
    updatedAt: new Date(),
  };
  await db()
    .insert(profile)
    .values({ ...values, userId: me.id })
    .onConflictDoUpdate({ set: values, target: profile.userId });
  revalidatePath("/", "layout");
}
