import type { VercelRequest, VercelResponse } from "@vercel/node";
import { desc, eq } from "drizzle-orm";
import {
  cleanResumeContent,
  SAMPLE_RESUME_CONTENT,
} from "../../config/resumeContent.js";
import {
  cleanResumeDesign,
  cleanResumeSlug,
  isResumeStatus,
  MAX_RESUME_TITLE,
  type ResumeRecord,
  type ResumeSummary,
} from "../../config/resumeRecord.js";
import { templateDesign } from "../../config/resumeTemplates.js";
import { resumes } from "../../db/resumesSchema.js";
import type { getBearerUser } from "./auth.js";
import { sanitizeText } from "./httpUrl.js";
import { getDb } from "./orm.js";
import { parseJsonBody } from "./parseBody.js";

/**
 * Resumes (patch 076), served from api/proposals so the project stays under
 * Vercel's function limit:
 *
 *   GET  /api/proposals?resumes=1          admin: every resume, newest first
 *   GET  /api/proposals?resume=<slug>      one; a draft only to an admin
 *   POST /api/proposals {action:"resume.create", title, slug, template?}
 *   POST /api/proposals {action:"resume.save", id, title?, slug?, status?,
 *                        content?, design?}
 *   POST /api/proposals {action:"resume.delete", id}
 *
 * Words and design are cleaned on the way in and again on the way out, so a
 * page never draws something the cleaners would not keep.
 */

type User = ReturnType<typeof getBearerUser>;
type Row = typeof resumes.$inferSelect;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const summaryOf = (row: Row): ResumeSummary => ({
  id: row.id,
  slug: row.slug,
  status: isResumeStatus(row.status) ? row.status : "draft",
  title: row.title,
  updatedAt: row.updatedAt.toISOString(),
});

const recordOf = (row: Row): ResumeRecord => ({
  ...summaryOf(row),
  content: cleanResumeContent(row.content),
  design: cleanResumeDesign(row.design),
});

const titleOf = (value: unknown): string =>
  typeof value === "string"
    ? sanitizeText(value).slice(0, MAX_RESUME_TITLE)
    : "";

const one = (value: unknown): string | undefined =>
  Array.isArray(value) ? String(value[0] ?? "") : (value as string | undefined);

const list = async (res: VercelResponse) => {
  const rows = await getDb()
    .select()
    .from(resumes)
    .orderBy(desc(resumes.updatedAt))
    .limit(200);
  return res.status(200).json(rows.map(summaryOf));
};

const read = async (user: User, res: VercelResponse, raw: string) => {
  const slug = cleanResumeSlug(raw);
  const [row] = slug
    ? await getDb().select().from(resumes).where(eq(resumes.slug, slug))
    : [];
  if (!row || (row.status !== "published" && !user)) {
    return res.status(404).json({ error: "Resume not found" });
  }
  // A public read may be cached for a minute; an admin's never.
  res.setHeader(
    "Cache-Control",
    user ? "no-store" : "public, s-maxage=60, stale-while-revalidate=300"
  );
  return res.status(200).json(recordOf(row));
};

const slugTaken = async (slug: string, exceptId?: string) => {
  const [row] = await getDb()
    .select({ id: resumes.id })
    .from(resumes)
    .where(eq(resumes.slug, slug));
  return Boolean(row && row.id !== exceptId);
};

const create = async (res: VercelResponse, body: Record<string, unknown>) => {
  const title = titleOf(body.title);
  const slug = cleanResumeSlug(body.slug);
  if (!title) {
    return res.status(400).json({ error: "Give the resume a name." });
  }
  if (!slug) {
    return res.status(400).json({
      error:
        "The address may use lowercase letters, numbers and single hyphens only.",
    });
  }
  if (await slugTaken(slug)) {
    return res.status(409).json({ error: `A resume already uses "${slug}".` });
  }
  const [row] = await getDb()
    .insert(resumes)
    .values({
      content: { ...SAMPLE_RESUME_CONTENT, name: title },
      design: templateDesign(body.template),
      slug,
      title,
    })
    .returning();
  return row
    ? res.status(201).json(recordOf(row))
    : res.status(500).json({ error: "Could not make the resume" });
};

/** The columns a save changes: only the ones the body names. */
const changesOf = (body: Record<string, unknown>, slug: string | null) => ({
  ...(body.content === undefined
    ? {}
    : { content: cleanResumeContent(body.content) }),
  ...(body.design === undefined
    ? {}
    : { design: cleanResumeDesign(body.design) }),
  ...(slug ? { slug } : {}),
  ...(isResumeStatus(body.status) ? { status: body.status } : {}),
  ...(titleOf(body.title) ? { title: titleOf(body.title) } : {}),
  updatedAt: new Date(),
});

const save = async (res: VercelResponse, body: Record<string, unknown>) => {
  const id = typeof body.id === "string" && UUID.test(body.id) ? body.id : "";
  if (!id) {
    return res.status(400).json({ error: "Which resume?" });
  }
  const slug = body.slug === undefined ? null : cleanResumeSlug(body.slug);
  if (body.slug !== undefined && !slug) {
    return res.status(400).json({
      error:
        "The address may use lowercase letters, numbers and single hyphens only.",
    });
  }
  if (slug && (await slugTaken(slug, id))) {
    return res.status(409).json({ error: `A resume already uses "${slug}".` });
  }
  const [row] = await getDb()
    .update(resumes)
    .set(changesOf(body, slug))
    .where(eq(resumes.id, id))
    .returning();
  return row
    ? res.status(200).json(recordOf(row))
    : res.status(404).json({ error: "Resume not found" });
};

const remove = async (res: VercelResponse, body: Record<string, unknown>) => {
  if (typeof body.id === "string" && UUID.test(body.id)) {
    await getDb().delete(resumes).where(eq(resumes.id, body.id));
  }
  return res.status(204).end();
};

const ACTIONS: Record<
  string,
  (res: VercelResponse, body: Record<string, unknown>) => Promise<unknown>
> = {
  "resume.create": create,
  "resume.delete": remove,
  "resume.save": save,
};

const actionOf = (req: VercelRequest): string => {
  const { action } = parseJsonBody(req.body);
  return typeof action === "string" ? action : "";
};

/** Whether a request to api/proposals is about resumes. */
export const isResumeRequest = (req: VercelRequest): boolean => {
  if (req.method === "GET") {
    return req.query.resume !== undefined || req.query.resumes !== undefined;
  }
  return req.method === "POST" && actionOf(req) in ACTIONS;
};

/** Answers a resume request (see the list at the top of this file). */
export const resumeRequest = async (
  req: VercelRequest,
  res: VercelResponse,
  user: User
): Promise<unknown> => {
  try {
    if (req.method === "GET") {
      const slug = one(req.query.resume);
      if (slug !== undefined) {
        return await read(user, res, slug);
      }
      return user
        ? await list(res)
        : res.status(401).json({ error: "Unauthorized" });
    }
    if (!user) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const act = ACTIONS[actionOf(req)];
    return act
      ? await act(res, parseJsonBody(req.body))
      : res.status(400).json({ error: "Unknown action" });
  } catch (e) {
    console.error("[resumes]", e);
    const message = e instanceof Error ? e.message : "";
    return message.includes("resumes")
      ? res.status(503).json({
          error:
            "Database schema is out of date. Run pnpm db:migrate against this deployment.",
        })
      : res.status(500).json({ error: "Request failed" });
  }
};

/** Whether a resume may be printed by this caller: its status, or null. */
export const resumeStatusOf = async (slug: string): Promise<string | null> => {
  const clean = cleanResumeSlug(slug);
  if (!clean) {
    return null;
  }
  const [row] = await getDb()
    .select({ status: resumes.status })
    .from(resumes)
    .where(eq(resumes.slug, clean));
  return row?.status ?? null;
};
