import type { BoardRole } from "./boardAccess.js";
import type { getSql } from "./db.js";
import { EmailNotConfiguredError, sendEmail } from "./email.js";
import { button, emailFrame, escapeHtml, P, SOFT } from "./emailLayout.js";
import { emailBrand, getSite } from "./site.js";

type Sql = ReturnType<typeof getSql>;

/** What became of a share's email: sent, not set up on this site, or failed. */
export type ShareEmail = "failed" | "not-configured" | "sent";

const CAN: Record<BoardRole, string> = {
  editor: "view, comment on and edit it",
  viewer: "view it and leave comments",
};

/** The email telling someone a board was shared with them. */
export const boardShareEmail = ({
  boardTitle,
  role,
  to,
  url,
}: {
  boardTitle: string;
  role: BoardRole;
  to: string;
  url: string;
}) => {
  const site = getSite();
  const brand = emailBrand(site);
  const subject = `${brand.ownerName} shared "${boardTitle}" with you`;
  const signIn = `Sign in with Google using ${to}: that is the address the board is shared with.`;
  const html = emailFrame({
    brand,
    content: [
      `<p ${P}>${escapeHtml(brand.ownerName)} shared the board <strong>${escapeHtml(boardTitle)}</strong> with you. You can ${CAN[role]}.</p>`,
      button(url, "Open the board"),
      `<p ${SOFT}>${escapeHtml(signIn)}</p>`,
    ].join(""),
    kicker: "Board shared",
    preheader: `You can ${CAN[role]}.`,
    title: boardTitle,
  });
  const text = [
    `${brand.ownerName} shared the board "${boardTitle}" with you.`,
    `You can ${CAN[role]}.`,
    "",
    `Open it: ${url}`,
    "",
    signIn,
  ].join("\n");
  return { html, subject, text };
};

/**
 * Emails someone a board was just shared with. A failure never undoes the
 * share: it is reported, so the person sharing can tell them another way.
 */
export const sendBoardShareEmail = async (
  sql: Sql,
  input: { boardId: string; origin: string; role: BoardRole; to: string }
): Promise<ShareEmail> => {
  try {
    const [board] = (await sql`
      SELECT title FROM boards WHERE id = ${input.boardId} LIMIT 1
    `) as { title: string }[];
    await sendEmail({
      ...boardShareEmail({
        boardTitle: board?.title || "A board",
        role: input.role,
        to: input.to,
        url: `${input.origin}/admin/boards/${input.boardId}`,
      }),
      to: input.to,
    });
    return "sent";
  } catch (err) {
    if (err instanceof EmailNotConfiguredError) {
      return "not-configured";
    }
    console.error("Board share email failed", err);
    return "failed";
  }
};
