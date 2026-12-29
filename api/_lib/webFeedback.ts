import type { VercelRequest, VercelResponse } from "@vercel/node";
import { and, eq } from "drizzle-orm";
import {
  cleanDraft,
  type FeedbackUser,
  feedbackKindList,
  isProjectKey,
  originOf,
  pageKey,
} from "../../config/webFeedback.js";
import { clientAuthUser } from "../../db/clientAuthSchema.js";
import { brandMembers } from "../../db/clientBrandsSchema.js";
import { assetComments } from "../../db/feedbackSchema.js";
import { getSessionUser } from "./auth.js";
import { emailOwnerReply, noticeClientFeedback } from "./feedbackNotice.js";
import {
  allowOrigin,
  type FeedbackProject,
  projectByKey,
  widgetTheme,
} from "./feedbackProjects.js";
import {
  addFeedback,
  commentOf,
  loadThreads,
  setResolved,
} from "./feedbackThreads.js";
import {
  type FeedbackSession,
  feedbackSessionOf,
  signFeedbackToken,
} from "./feedbackToken.js";
import { getDb } from "./orm.js";
import { parseJsonBody } from "./parseBody.js";
import { getSite } from "./site.js";

/**
 * The feedback widget's side of /api/collections (here because the project
 * is at Vercel's function limit), all under ?feedback=<op>&key=<project>:
 *
 *   GET  config   → the project's name and the widget's look; only for a
 *                   page whose address the project allows
 *   GET  me       → who the widget's token is
 *   GET  comments&url= → the page's threads, newest first
 *   POST create   → a comment or reply (FeedbackDraft)
 *   POST status   → { id, resolved }: theirs, or any for the admin
 *   POST grant    → { origin }, with the site's own token: the widget's
 *                   token for that page, made by the sign-in popup
 *
 * Every answer but grant's goes to another website, so CORS is answered
 * here per project, never by cors.ts's list.
 */

export const isFeedbackRequest = (req: VercelRequest): boolean =>
  typeof req.query.feedback === "string" && req.query.feedback !== "admin";

interface Answer {
  body: unknown;
  status: number;
}

const fail = (status: number, error: string): Answer => ({
  body: { error },
  status,
});

const allowCors = (req: VercelRequest, res: VercelResponse) => {
  const { origin } = req.headers;
  if (typeof origin === "string" && origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization"
    );
    res.setHeader("Access-Control-Max-Age", "86400");
    res.setHeader("Vary", "Origin");
  }
};

/** The admin, or a client the project is open to: its brand's, if it has one. */
const mayUse = async (project: FeedbackProject, userId: string) => {
  if (!project.kitId) {
    return true;
  }
  const [row] = await getDb()
    .select({ userId: brandMembers.userId })
    .from(brandMembers)
    .where(
      and(
        eq(brandMembers.kitId, project.kitId),
        eq(brandMembers.userId, userId)
      )
    )
    .limit(1);
  return Boolean(row);
};

/** How a client is named on their comments: their account's name, or address. */
const nameOf = async (email: string): Promise<string> => {
  const [row] = await getDb()
    .select({ name: clientAuthUser.name })
    .from(clientAuthUser)
    .where(eq(clientAuthUser.email, email))
    .limit(1);
  return row?.name?.trim() || email.split("@")[0] || email;
};

/** The sign-in popup's trade: the site's token for the widget's own. */
const grant = async (
  req: VercelRequest,
  project: FeedbackProject
): Promise<Answer> => {
  const user = getSessionUser(req.headers.authorization);
  if (!user) {
    return fail(401, "Sign in first");
  }
  const body = parseJsonBody(req.body) as { origin?: unknown };
  const origin = originOf(body.origin);
  if (!(origin && (await allowOrigin(project, origin)))) {
    return fail(403, "This website isn't on the project's list yet.");
  }
  if (user.role !== "admin" && !(await mayUse(project, user.userId))) {
    return fail(
      403,
      "Your account isn't on this project yet. Ask for the brand to be shared with you."
    );
  }
  const name =
    user.role === "admin" ? getSite().ownerName : await nameOf(user.email);
  const who: FeedbackUser = { email: user.email, name, role: user.role };
  const token = signFeedbackToken({
    ...who,
    projectId: project.id,
    userId: user.userId,
  });
  return { body: { origin, token, user: who }, status: 200 };
};

const comments = async (
  req: VercelRequest,
  project: FeedbackProject,
  session: FeedbackSession
): Promise<Answer> => {
  const url = pageKey(req.query.url);
  if (!url) {
    return fail(400, "Which page?");
  }
  const threads = await loadThreads(
    and(eq(assetComments.projectId, project.id), eq(assetComments.url, url)),
    (r) => session.role === "admin" || r.authorId === session.userId
  );
  return { body: { threads }, status: 200 };
};

const create = async (
  req: VercelRequest,
  project: FeedbackProject,
  session: FeedbackSession
): Promise<Answer> => {
  const draft = cleanDraft(parseJsonBody(req.body));
  if (typeof draft === "string") {
    return fail(400, draft);
  }
  const row = await addFeedback(project.id, draft, {
    name: session.name,
    userId: session.userId,
  });
  if (typeof row === "string") {
    return fail(404, row);
  }
  const said = { ...row, author: session.name };
  if (session.role === "admin" && row.parentId) {
    await emailOwnerReply(
      project,
      { ...said, parentId: row.parentId },
      session.userId
    );
  } else if (session.role !== "admin") {
    await noticeClientFeedback(project, said);
  }
  return { body: { id: row.id }, status: 201 };
};

const setStatus = async (
  req: VercelRequest,
  project: FeedbackProject,
  session: FeedbackSession
): Promise<Answer> => {
  const body = parseJsonBody(req.body) as { id?: unknown; resolved?: unknown };
  const row =
    typeof body.id === "string" ? await commentOf(project.id, body.id) : null;
  if (!row || row.parentId) {
    return fail(404, "That comment is gone");
  }
  if (session.role !== "admin" && row.authorId !== session.userId) {
    return fail(403, "Only its writer or the designer can do that");
  }
  await setResolved(row.id, body.resolved === true);
  return { body: { ok: true }, status: 200 };
};

/** What the widget asked for, once the project and the page are known. */
const route = async (
  req: VercelRequest,
  op: string,
  project: FeedbackProject
): Promise<Answer> => {
  if (op === "grant" && req.method === "POST") {
    return await grant(req, project);
  }
  const origin = originOf(req.headers.origin);
  if (!(await allowOrigin(project, origin))) {
    return fail(403, "This website isn't on the project's list yet.");
  }
  if (op === "config") {
    return {
      body: {
        kinds: feedbackKindList(),
        project: { name: project.name },
        theme: await widgetTheme(),
      },
      status: 200,
    };
  }
  const session = feedbackSessionOf(req.headers.authorization, project.id);
  if (!session) {
    return fail(401, "Sign in to see feedback");
  }
  if (op === "me") {
    const { email, name, role } = session;
    return { body: { user: { email, name, role } }, status: 200 };
  }
  if (op === "comments" && req.method === "GET") {
    return await comments(req, project, session);
  }
  if (op === "create" && req.method === "POST") {
    return await create(req, project, session);
  }
  if (op === "status" && req.method === "POST") {
    return await setStatus(req, project, session);
  }
  return fail(404, "Unknown feedback request");
};

export const feedbackRequest = async (
  req: VercelRequest,
  res: VercelResponse
) => {
  allowCors(req, res);
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  const op = String(req.query.feedback);
  const { key } = req.query;
  if (!isProjectKey(key)) {
    res.status(400).json({ error: "That feedback key isn't valid" });
    return;
  }
  try {
    const project = await projectByKey(key);
    const answer = project
      ? await route(req, op, project)
      : fail(404, "No feedback project has that key");
    res.status(answer.status).json(answer.body);
  } catch (err) {
    console.error("Feedback request failed", err);
    res.status(500).json({ error: "Something went wrong. Try again." });
  }
};
