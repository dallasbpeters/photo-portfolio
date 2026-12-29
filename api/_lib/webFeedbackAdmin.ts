import type { VercelRequest, VercelResponse } from "@vercel/node";
import { and, eq, isNotNull, type SQL } from "drizzle-orm";
import { cleanDraft } from "../../config/webFeedback.js";
import { assetComments } from "../../db/feedbackSchema.js";
import { getBearerUser } from "./auth.js";
import { emailOwnerReply } from "./feedbackNotice.js";
import {
  cleanProjectFields,
  createProject,
  deleteProject,
  listProjects,
  projectById,
  rotateProjectKey,
  updateProject,
} from "./feedbackProjects.js";
import {
  addFeedback,
  loadThreads,
  removeFeedback,
  setResolved,
} from "./feedbackThreads.js";
import { parseJsonBody } from "./parseBody.js";
import { getSite } from "./site.js";

/**
 * The admin's side of website feedback, at /api/collections?feedback=admin
 * (the Comments page's Websites tab):
 *
 *   GET  ?feedback=admin            → { projects }
 *   GET  ?feedback=admin&inbox=1&project=&status=open|resolved|all
 *                                   → { threads }
 *   POST { action: "project.create" | "project.update" | "project.rotate"
 *        | "project.delete" | "reply" | "status" | "remove", ... }
 */

export const isFeedbackAdminRequest = (req: VercelRequest): boolean =>
  req.query.feedback === "admin";

type Body = Record<string, unknown>;
const UUID = /^[0-9a-f-]{36}$/i;
const idOf = (v: unknown): string | null =>
  typeof v === "string" && UUID.test(v) ? v : null;

const inbox = async (req: VercelRequest) => {
  const filters: (SQL | undefined)[] = [isNotNull(assetComments.projectId)];
  const project = idOf(req.query.project);
  if (project) {
    filters.push(eq(assetComments.projectId, project));
  }
  if (req.query.status === "open") {
    filters.push(eq(assetComments.resolved, false));
  } else if (req.query.status === "resolved") {
    filters.push(eq(assetComments.resolved, true));
  }
  return await loadThreads(and(...filters), () => true, 300);
};

const projectAction = async (action: string, body: Body) => {
  const id = idOf(body.id);
  if (action === "project.create") {
    const fields = cleanProjectFields(body);
    if (typeof fields === "string") {
      return { error: fields };
    }
    return { id: await createProject(fields) };
  }
  if (!id) {
    return { error: "Which project?" };
  }
  if (action === "project.update") {
    const fields = cleanProjectFields(body);
    if (typeof fields === "string") {
      return { error: fields };
    }
    await updateProject(id, fields);
  } else if (action === "project.rotate") {
    await rotateProjectKey(id);
  } else if (action === "project.delete") {
    await deleteProject(id);
  }
  return { ok: true };
};

const reply = async (body: Body, adminId: string) => {
  const project = idOf(body.projectId)
    ? await projectById(String(body.projectId))
    : null;
  if (!project) {
    return { error: "Which project?" };
  }
  const draft = cleanDraft({ ...body, url: "https://reply.invalid/" });
  if (typeof draft === "string" || !draft.parentId) {
    return { error: typeof draft === "string" ? draft : "Reply to what?" };
  }
  const row = await addFeedback(project.id, draft, {
    name: getSite().ownerName,
    userId: adminId,
  });
  if (typeof row === "string") {
    return { error: row };
  }
  await emailOwnerReply(project, { ...row, parentId: draft.parentId }, adminId);
  return { id: row.id };
};

const act = async (body: Body, adminId: string) => {
  const action = typeof body.action === "string" ? body.action : "";
  if (action.startsWith("project.")) {
    return await projectAction(action, body);
  }
  if (action === "reply") {
    return await reply(body, adminId);
  }
  const id = idOf(body.id);
  if (!id) {
    return { error: "Which comment?" };
  }
  if (action === "status") {
    await setResolved(id, body.resolved === true);
  } else if (action === "remove") {
    await removeFeedback(id);
  } else {
    return { error: "Unknown action" };
  }
  return { ok: true };
};

export const feedbackAdminRequest = async (
  req: VercelRequest,
  res: VercelResponse
) => {
  const admin = getBearerUser(req.headers.authorization);
  if (!admin) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const body = req.query.inbox
        ? { threads: await inbox(req) }
        : { projects: await listProjects() };
      res.status(200).json(body);
      return;
    }
    if (req.method !== "POST") {
      res.status(405).json({ error: "Method not allowed" });
      return;
    }
    const answer = await act(parseJsonBody(req.body) as Body, admin.userId);
    res.status("error" in answer ? 400 : 200).json(answer);
  } catch (err) {
    console.error("Feedback admin request failed", err);
    res.status(500).json({ error: "Something went wrong. Try again." });
  }
};
