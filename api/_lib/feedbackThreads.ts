import { and, asc, desc, eq, inArray, isNull, type SQL } from "drizzle-orm";
import type { PinKind } from "../../config/pinKinds.js";
import {
  cleanView,
  FEEDBACK_KINDS,
  type FeedbackComment,
  type FeedbackDraft,
  type FeedbackThread,
} from "../../config/webFeedback.js";
import { assetComments } from "../../db/feedbackSchema.js";
import { getDb } from "./orm.js";
import { persistBytes } from "./persistGenerated.js";

/**
 * Reading and writing feedback in asset_comments, for the widget
 * (webFeedback.ts) and the admin (webFeedbackAdmin.ts) alike.
 */

type Row = typeof assetComments.$inferSelect;

const kindOf = (v: string | null): PinKind | null =>
  v && (FEEDBACK_KINDS as readonly string[]).includes(v)
    ? (v as PinKind)
    : null;

const toComment = (row: Row, mine: (r: Row) => boolean): FeedbackComment => ({
  author: row.author,
  body: row.body,
  createdAt: row.createdAt.toISOString(),
  id: row.id,
  kind: kindOf(row.kind),
  mine: mine(row),
  pageTitle: row.pageTitle,
  parentId: row.parentId,
  projectId: row.projectId,
  resolved: row.resolved,
  screenshotUrl: row.screenshotUrl,
  selector: row.selector,
  url: row.url,
  view: cleanView(row.view),
  x: row.x,
  y: row.y,
});

/** First comments matching `where`, each with its replies. */
export const loadThreads = async (
  where: SQL | undefined,
  mine: (r: Row) => boolean,
  limit = 200
): Promise<FeedbackThread[]> => {
  const db = getDb();
  const tops = await db
    .select()
    .from(assetComments)
    .where(and(where, isNull(assetComments.parentId)))
    .orderBy(desc(assetComments.createdAt))
    .limit(limit);
  if (tops.length === 0) {
    return [];
  }
  const replies = await db
    .select()
    .from(assetComments)
    .where(
      inArray(
        assetComments.parentId,
        tops.map((t) => t.id)
      )
    )
    .orderBy(asc(assetComments.createdAt));
  const byParent = new Map<string, FeedbackComment[]>();
  for (const r of replies) {
    const list = byParent.get(r.parentId ?? "") ?? [];
    list.push(toComment(r, mine));
    byParent.set(r.parentId ?? "", list);
  }
  return tops.map((t) => ({
    ...toComment(t, mine),
    replies: byParent.get(t.id) ?? [],
  }));
};

/** One comment of the project, or null. */
export const commentOf = async (projectId: string, id: string) => {
  const [row] = await getDb()
    .select()
    .from(assetComments)
    .where(
      and(eq(assetComments.id, id), eq(assetComments.projectId, projectId))
    )
    .limit(1);
  return row ?? null;
};

const SCREENSHOT = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/;

/** Stores a screenshot data URL in Blob; null when there is none. */
const storeScreenshot = async (
  projectId: string,
  dataUrl: string | null
): Promise<string | null> => {
  const match = dataUrl ? SCREENSHOT.exec(dataUrl) : null;
  if (!(match?.[1] && match[2])) {
    return null;
  }
  return await persistBytes(
    Buffer.from(match[2], "base64"),
    `feedback/${projectId}`,
    match[1]
  );
};

export interface Author {
  name: string;
  userId: string;
}

/**
 * Saves a comment or reply. A reply joins its thread's page, and must
 * answer a first comment of the same project. Returns the new row, or a
 * string that says what is wrong.
 */
export const addFeedback = async (
  projectId: string,
  draft: FeedbackDraft,
  author: Author
): Promise<Row | string> => {
  let { url } = draft;
  if (draft.parentId) {
    const parent = await commentOf(projectId, draft.parentId);
    if (!parent || parent.parentId) {
      return "That comment is gone";
    }
    ({ url } = parent);
  }
  const screenshotUrl = await storeScreenshot(projectId, draft.screenshot);
  const [row] = await getDb()
    .insert(assetComments)
    .values({
      author: author.name,
      authorId: author.userId,
      body: draft.body,
      kind: draft.kind,
      pageTitle: draft.pageTitle,
      parentId: draft.parentId,
      projectId,
      screenshotUrl,
      selector: draft.selector,
      url,
      view: draft.view,
      x: draft.x,
      y: draft.y,
    })
    .returning();
  return row ?? "Couldn't save the comment";
};

export const setResolved = async (id: string, resolved: boolean) => {
  await getDb()
    .update(assetComments)
    .set({ resolved, resolvedAt: resolved ? new Date() : null })
    .where(eq(assetComments.id, id));
};

/** Deletes a comment; a first comment takes its replies with it. */
export const removeFeedback = async (id: string) => {
  await getDb().delete(assetComments).where(eq(assetComments.id, id));
};
