import type { ReviewUpdate, UpdateItem } from "../../config/reviewUpdate.js";
import {
  button,
  EMAIL_INK_SOFT,
  EMAIL_RULE,
  type EmailBrand,
  emailFrame,
  escapeHtml,
  FONT,
  H3,
  LABEL,
  P,
  SOFT,
} from "./emailLayout.js";
import { isPrivateBlobUrl } from "./reviewImages.js";
import type { ReviewDto } from "./reviews.js";

/**
 * The email that sends a review to the client: a note and the link, in the
 * same frame as the proposal mails. The review stays on the page.
 */
export interface ReviewLinkInput {
  brand: EmailBrand;
  note: string;
  ownerName: string;
  password?: string;
  review: ReviewDto;
  url: string;
}

const WORD_BREAK = /\s+/;
const PARAGRAPH_BREAK = /\n\s*\n/;
const LINE_BREAK = /\n/g;

export const reviewLinkEmail = ({
  brand,
  review,
  note,
  ownerName,
  password,
  url,
}: ReviewLinkInput) => {
  const who = review.clientName.trim().split(WORD_BREAK)[0] ?? "";
  const greeting = who ? `Hi ${who},` : "Hi,";
  const notes = review.doc.screens.reduce((n, s) => n + s.pins.length, 0);
  const body = note.trim()
    ? note.trim()
    : `Here's my review of the site: ${review.doc.screens.length} screens with ${notes} numbered notes on what works, what gets in the way, and what I'd change.`;
  const how =
    "Each screenshot has numbered pins; the notes under it match the numbers. Reply to this email with any questions.";
  const passwordHtml = password
    ? `<p ${P}>Review password: <strong>${escapeHtml(password)}</strong></p>`
    : "";
  // The first captured screen, so the client sees the work before clicking
  // through. Plain screenshot: pins and markup live on the page, where they
  // can sit beside their notes.
  // Private pictures stay out: an email lasts, a signed link does not, and
  // the review behind its password is where they belong.
  const lead = review.doc.screens.find(
    (s) => s.image && !isPrivateBlobUrl(s.image.url)
  );
  const preview = lead?.image
    ? `<p style="margin:0 0 20px"><a href="${escapeHtml(url)}"><img alt="${escapeHtml(lead.title || review.title)}" src="${escapeHtml(lead.image.url)}" style="display:block;width:100%;max-width:560px;height:auto;border:1px solid #e5e5e5;border-radius:6px" width="560"></a></p>`
    : "";
  const paragraphs = body
    .split(PARAGRAPH_BREAK)
    .map((p) => p.trim())
    .filter(Boolean);
  const html = emailFrame({
    brand,
    content: `<p ${P}>${escapeHtml(greeting)}</p>
${paragraphs.map((p) => `<p ${P}>${escapeHtml(p).replace(LINE_BREAK, "<br>")}</p>`).join("")}
${preview}
<p ${P}>${escapeHtml(how)}</p>
${passwordHtml}
${button(url, "Open the review")}
<p ${SOFT}><a href="${escapeHtml(url)}" style="color:inherit">${escapeHtml(url)}</a></p>
<p ${P}>${escapeHtml(ownerName)}</p>`,
    kicker: "Site review",
    preheader: paragraphs[0] ?? "",
    title: review.title,
  });
  const text = [
    greeting,
    "",
    body,
    "",
    how,
    ...(password ? ["", `Review password: ${password}`] : []),
    "",
    url,
    "",
    ownerName,
  ].join("\n");
  return { html, subject: `Review: ${review.title}`, text };
};

/**
 * The follow-up to a client's comments: a short note, then what changed
 * since the last email (replies to their comments, comments resolved), and
 * the link back. Their words are quoted so they needn't open the page to
 * know which comment a reply answers.
 */
export interface ReviewUpdateInput {
  brand: EmailBrand;
  note: string;
  ownerName: string;
  review: ReviewDto;
  update: ReviewUpdate;
  url: string;
}

const MAX_QUOTE = 280;
const SPACES = /\s+/g;

const clip = (s: string): string => {
  const flat = s.replace(SPACES, " ").trim();
  return flat.length > MAX_QUOTE ? `${flat.slice(0, MAX_QUOTE - 1)}…` : flat;
};

const QUOTE = `style="margin:0 0 8px;padding:0 0 0 12px;font-family:${FONT};border-left:3px solid ${EMAIL_RULE};font-size:14px;line-height:1.55;color:${EMAIL_INK_SOFT}"`;

const itemHtml = (item: UpdateItem): string =>
  `<div style="margin:0 0 18px">
<p ${LABEL}>${escapeHtml(item.label)}</p>
${item.comment ? `<p ${QUOTE}>${escapeHtml(clip(item.comment))}</p>` : ""}
${item.reply ? `<p ${P}>${escapeHtml(item.reply).replace(LINE_BREAK, "<br>")}</p>` : ""}
</div>`;

const itemText = (item: UpdateItem): string =>
  [`${item.label}`, item.comment ? `> ${clip(item.comment)}` : "", item.reply]
    .filter(Boolean)
    .join("\n");

export const reviewUpdateEmail = ({
  brand,
  note,
  ownerName,
  review,
  update,
  url,
}: ReviewUpdateInput) => {
  const who = review.clientName.trim().split(WORD_BREAK)[0] ?? "";
  const greeting = who ? `Hi ${who},` : "Hi,";
  const { replies, resolved } = update;
  const counts = [
    replies.length > 0
      ? `${replies.length} ${replies.length === 1 ? "reply" : "replies"} to your comments`
      : "",
    resolved.length > 0
      ? `${resolved.length} ${resolved.length === 1 ? "comment" : "comments"} marked resolved`
      : "",
  ].filter(Boolean);
  const intro =
    note.trim() ||
    (counts.length > 0
      ? `I've been through your comments on the review: ${counts.join(" and ")}.`
      : "I've updated the review.");
  const paragraphs = intro
    .split(PARAGRAPH_BREAK)
    .map((p) => p.trim())
    .filter(Boolean);
  const html = emailFrame({
    brand,
    content: `<p ${P}>${escapeHtml(greeting)}</p>
${paragraphs.map((p) => `<p ${P}>${escapeHtml(p).replace(LINE_BREAK, "<br>")}</p>`).join("")}
${replies.length > 0 ? `<p ${H3}>Replies</p>${replies.map(itemHtml).join("")}` : ""}
${resolved.length > 0 ? `<p ${H3}>Resolved</p>${resolved.map(itemHtml).join("")}` : ""}
${button(url, "Open the review")}
<p ${SOFT}>Reply to this email, or comment on the review, with anything else.</p>
<p ${P}>${escapeHtml(ownerName)}</p>`,
    kicker: "Review update",
    preheader: counts.join(" · ") || paragraphs[0] || "",
    title: review.title,
  });
  const text = [
    greeting,
    "",
    intro,
    ...(replies.length > 0
      ? ["", "REPLIES", "", ...replies.map(itemText)]
      : []),
    ...(resolved.length > 0
      ? ["", "RESOLVED", "", ...resolved.map(itemText)]
      : []),
    "",
    url,
    "",
    ownerName,
  ].join("\n");
  return { html, subject: `Update on your comments: ${review.title}`, text };
};
