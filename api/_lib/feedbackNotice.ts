import { and, eq, inArray, ne, or } from "drizzle-orm";
import { assetComments } from "../../db/feedbackSchema.js";
import { getSql } from "./db.js";
import { EmailNotConfiguredError, sendEmail } from "./email.js";
import { button, emailFrame, escapeHtml, P, SOFT } from "./emailLayout.js";
import { notify } from "./notify.js";
import { getDb, schema } from "./orm.js";
import { emailBrand, getSite } from "./site.js";

/**
 * Who hears about website feedback: the owner, of every client comment
 * (the activity feed, a push and an email); a client, of the owner's reply
 * in a thread they wrote in.
 */

const MAX_BODY = 280;

const clip = (s: string): string => {
  const flat = s.replace(/\s+/g, " ").trim();
  return flat.length > MAX_BODY ? `${flat.slice(0, MAX_BODY - 1)}…` : flat;
};

interface Said {
  author: string;
  body: string;
  id: string;
  parentId: string | null;
  url: string;
}

export const noticeClientFeedback = async (
  project: { id: string; name: string },
  said: Said
) => {
  await notify(getSql(), {
    body: `“${clip(said.body)}” on ${said.url}`,
    dedupeKey: `feedback:${said.id}`,
    email: true,
    kind: "feedback.comment",
    meta: { projectId: project.id, url: said.url },
    subjectId: project.id,
    subjectType: "feedback",
    title: said.parentId
      ? `${said.author} replied on ${project.name}`
      : `${said.author} left feedback on ${project.name}`,
    url: "/admin/comments?tab=websites",
  });
};

/** The addresses of the clients who wrote in a thread, but not `except`. */
const threadClients = async (threadId: string, except: string) => {
  const db = getDb();
  const writers = await db
    .selectDistinct({ id: assetComments.authorId })
    .from(assetComments)
    .where(
      and(
        or(
          eq(assetComments.id, threadId),
          eq(assetComments.parentId, threadId)
        ),
        ne(assetComments.authorId, except)
      )
    );
  const ids = writers
    .map((w) => w.id)
    .filter((id): id is string => Boolean(id));
  if (ids.length === 0) {
    return [];
  }
  const rows = await db
    .select({ email: schema.users.email })
    .from(schema.users)
    .where(and(inArray(schema.users.id, ids), eq(schema.users.role, "member")));
  return rows.map((r) => r.email);
};

/** Emails the thread's clients that the owner answered. */
export const emailOwnerReply = async (
  project: { name: string },
  said: Said & { parentId: string },
  ownerId: string
) => {
  const to = await threadClients(said.parentId, ownerId);
  if (to.length === 0) {
    return;
  }
  const brand = emailBrand(getSite());
  const subject = `${brand.ownerName} replied to your feedback on ${project.name}`;
  const note =
    "Reply on the page itself: open it and click the feedback button.";
  const html = emailFrame({
    brand,
    content: [
      `<p ${P}>${escapeHtml(clip(said.body))}</p>`,
      button(said.url, "Open the page"),
      `<p ${SOFT}>${escapeHtml(note)}</p>`,
    ].join(""),
    kicker: "Feedback",
    preheader: clip(said.body),
    title: subject,
  });
  await Promise.all(
    to.map((address) =>
      sendEmail({
        html,
        subject,
        text: `${said.body}\n\n${said.url}\n\n${note}`,
        to: address,
      }).catch((err: unknown) => {
        if (!(err instanceof EmailNotConfiguredError)) {
          console.error("Feedback reply email failed", err);
        }
      })
    )
  );
};
