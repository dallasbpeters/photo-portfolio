import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { type DraftRow, draft, profile, user } from "@/db/schema";
import { cleanSlots } from "@/drafts/calendar";
import {
  DEFAULT_TOPICS,
  type Draft,
  type DraftStatus,
  type Profile,
} from "@/drafts/types";
import { requireAdmin, requireUser } from "./auth";
import { settleScheduled } from "./scheduled";

/** What the screens read, always for the signed-in person only. */

const STATUSES: DraftStatus[] = ["draft", "in-review", "scheduled", "posted"];

export const toDraft = (row: DraftRow): Draft => ({
  angle: row.angle,
  id: row.id,
  postError: row.postError ?? null,
  postedAt: row.postedAt?.toISOString() ?? null,
  postOpenedAt: row.postOpenedAt?.toISOString() ?? null,
  postOpenedOn:
    row.postOpenedOn === "linkedin" || row.postOpenedOn === "substack"
      ? row.postOpenedOn
      : null,
  postUrl: row.postUrl ?? null,
  scheduledFor: row.scheduledFor?.toISOString() ?? null,
  status: STATUSES.includes(row.status as DraftStatus)
    ? (row.status as DraftStatus)
    : "draft",
  storyId: row.storyId,
  storyTitle: row.storyTitle,
  text: row.text,
  updatedAt: row.updatedAt.toISOString(),
});

export const myDrafts = async (): Promise<Draft[]> => {
  const me = await requireUser();
  // Scheduled posts whose time has come: posted or failed, as Zernio says.
  await settleScheduled(me.id).catch(() => undefined);
  const rows = await db()
    .select()
    .from(draft)
    .where(eq(draft.userId, me.id))
    .orderBy(desc(draft.updatedAt));
  return rows.map(toDraft);
};

export const myDraft = async (id: string): Promise<Draft | null> => {
  const me = await requireUser();
  await settleScheduled(me.id).catch(() => undefined);
  const [row] = await db()
    .select()
    .from(draft)
    .where(and(eq(draft.id, id), eq(draft.userId, me.id)));
  return row ? toDraft(row) : null;
};

/** The open draft for a story, if this person has started one. */
export const myOpenDraftFor = async (storyId: string): Promise<Draft | null> =>
  (await myDrafts()).find(
    (d) => d.storyId === storyId && d.status !== "posted"
  ) ?? null;

export const myProfile = async (): Promise<Profile> =>
  profileFor(await requireUser());

/** A person's profile, for whoever is acting for them (the connector too). */
export const profileFor = async (me: {
  email: string;
  id: string;
  name: string;
}): Promise<Profile> => {
  const [row] = await db()
    .select()
    .from(profile)
    .where(eq(profile.userId, me.id));
  const delivery = row?.delivery;
  return {
    delivery: delivery === "slack" || delivery === "app" ? delivery : "email",
    deliveryTime: row?.deliveryTime ?? "07:00",
    email: me.email,
    feeds: row?.feeds ?? [],
    name: me.name,
    never: row?.never ?? [],
    postSlots: cleanSlots(row?.postSlots),
    role: row?.role ?? "",
    topics: row?.topics ?? DEFAULT_TOPICS,
    voiceSamples: row?.voiceSamples ?? "",
  };
};

export interface ReviewItem {
  author: { name: string; role: string };
  draft: Draft;
}

/** Every post waiting for review, oldest first. Admins only. */
export const reviewQueue = async (): Promise<ReviewItem[]> => {
  await requireAdmin();
  const rows = await db()
    .select({ draft, name: user.name, role: profile.role })
    .from(draft)
    .innerJoin(user, eq(user.id, draft.userId))
    .leftJoin(profile, eq(profile.userId, draft.userId))
    .where(eq(draft.status, "in-review"))
    .orderBy(draft.updatedAt);
  return rows.map((r) => ({
    author: { name: r.name, role: r.role ?? "" },
    draft: toDraft(r.draft),
  }));
};
