import type { Email } from "./email";

/**
 * Every message the app sends, in one place, as plain words. Each takes
 * what it needs and returns the email; sending is lib/email's job.
 */

const firstName = (name: string) => name.trim().split(" ")[0] || "there";

export const welcomeEmail = (
  to: { email: string; name: string },
  appUrl: string
): Email => ({
  action: { label: "Set up My Voice", url: `${appUrl}/voice` },
  eyebrow: "Welcome",
  heading: "Your desk is ready",
  lines: [
    `Hi ${firstName(to.name)},`,
    "Your Unruly Authors account is ready. Every morning the Wire brings the news in your field, each story stamped with who is making the claim. You turn one into a post you can put your name to.",
  ],
  steps: [
    "Set up My Voice: your role, your topics and a few past posts, so drafts sound like you.",
    "Pick a story on the Wire and choose an angle.",
    "Edit the draft on the Desk, check it, and post it to LinkedIn under your own name.",
  ],
  subject: "Welcome to Unruly Authors",
  to: to.email,
});

export const inviteEmail = (
  to: { email: string; name: string },
  by: string,
  url: string
): Email => ({
  action: { label: "Set my password", url },
  eyebrow: "You're invited",
  heading: "Join Unruly Authors",
  lines: [
    `Hi ${firstName(to.name)},`,
    `${by} added you to Unruly Authors. It turns the day's news into LinkedIn posts you can put your name to.`,
    "Set a password to sign in. The link works for 3 days.",
  ],
  subject: `${by} added you to Unruly Authors`,
  to: to.email,
});

/** An owner's invitation to their team: a sign-up link and the code. */
export const teamInviteEmail = (
  to: { email: string; name: string },
  invite: { by: string; code: string; days: number; team: string },
  appUrl: string
): Email => ({
  action: {
    label: "Join the team",
    url: `${appUrl}/sign-up?code=${invite.code}&email=${encodeURIComponent(to.email)}`,
  },
  eyebrow: "You're invited",
  heading: `Join ${invite.team}`,
  lines: [
    `Hi ${firstName(to.name)},`,
    `${invite.by} invited you to write with ${invite.team} on Unruly Authors. It turns the day's news into LinkedIn posts you can put your name to.`,
    `Your sign-up code is ${invite.code}. Make your account with this email address and the code, and you join the team. The code works for ${invite.days} days.`,
    `Already have an account? Sign in at ${appUrl}/sign-in and enter the code.`,
  ],
  subject: `${invite.by} invited you to ${invite.team} on Unruly Authors`,
  to: to.email,
});

export const resetEmail = (
  to: { email: string; name: string },
  url: string
): Email => ({
  action: { label: "Choose a new password", url },
  eyebrow: "Your account",
  heading: "Reset your password",
  lines: [
    `Hi ${firstName(to.name)},`,
    "Someone asked to reset the password for this account. If it was you, use the link below. It works for 3 days.",
    "If it wasn't you, ignore this email. Your password stays the same.",
  ],
  subject: "Reset your Unruly Authors password",
  to: to.email,
});

export const reviewEmail = (
  admins: string[],
  author: string,
  storyTitle: string,
  url: string
): Email => ({
  action: { label: "Read the post", url },
  eyebrow: "For review",
  heading: storyTitle,
  lines: [`${author} sent a post for review.`, `It is about: ${storyTitle}`],
  subject: `For review: ${author}'s post`,
  to: admins,
});

export type AccessChange = "admin" | "author" | "blocked" | "unblocked";

const ACCESS_LINES: Record<AccessChange, string> = {
  admin:
    "You are now an admin. You can add people, and manage their accounts, from the Admin page.",
  author:
    "You are no longer an admin. Your account and drafts stay as they are.",
  blocked:
    "Your account is blocked, so you can't sign in. Ask your admin if this is a mistake.",
  unblocked: "Your account is unblocked. You can sign in again.",
};

export const accessEmail = (
  to: { email: string; name: string },
  change: AccessChange,
  appUrl: string
): Email => ({
  ...(change === "blocked"
    ? {}
    : { action: { label: "Open Unruly Authors", url: `${appUrl}/wire` } }),
  eyebrow: "Your account",
  heading:
    change === "blocked" || change === "unblocked"
      ? `Account ${change}`
      : "Your role changed",
  lines: [`Hi ${firstName(to.name)},`, ACCESS_LINES[change]],
  subject:
    change === "blocked" || change === "unblocked"
      ? `Your Unruly Authors account is ${change}`
      : "Your Unruly Authors role changed",
  to: to.email,
});

export type Verdict = "approved" | "changes";

export const answerEmail = (
  to: { email: string; name: string },
  verdict: Verdict,
  review: { by: string; note: string; storyTitle: string; url: string }
): Email => ({
  action: { label: "Open the post", url: review.url },
  eyebrow: verdict === "approved" ? "Approved" : "Sent back",
  heading: verdict === "approved" ? "Ready to post" : "One more pass",
  lines: [
    `Hi ${firstName(to.name)},`,
    verdict === "approved"
      ? `${review.by} approved your post about "${review.storyTitle}". Post it when you're ready.`
      : `${review.by} sent your post about "${review.storyTitle}" back with a note.`,
    ...(review.note.trim() ? [`"${review.note.trim()}"`] : []),
  ],
  subject:
    verdict === "approved"
      ? "Your post is approved"
      : "Your post needs another look",
  to: to.email,
});
