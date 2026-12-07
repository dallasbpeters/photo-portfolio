/**
 * The two plans, as the Pricing page and the Billing page show them. Plain
 * data, so the browser can read it. Team is paid per author, by card,
 * through Stripe; Enterprise is agreed by hand. The Team price an admin
 * sets on the Billing page replaces DEFAULT_SEAT_CENTS.
 */

export const DEFAULT_SEAT_CENTS = 3900;
export const TRIAL_DAYS = 14;

export const PLANS = {
  enterprise: {
    blurb: "For a company that wants its own sources, rules and help.",
    features: [
      "Everything in Team",
      "Your own story database, read directly",
      "A company-wide never-in-a-post list",
      "Voice set-up for every author, done with you",
      "Paid by invoice, yearly",
      "A named person to call",
    ],
    name: "Enterprise",
  },
  team: {
    blurb: "For a team of authors posting under their own names.",
    features: [
      "The Wire every morning, with trust stamps",
      "The Desk: angles, drafts in your voice, checks",
      "LinkedIn preview of every post",
      "Review queue, with email to authors and admins",
      "Stories from a feed or a webhook",
      "Webhooks out, for your other tools",
    ],
    name: "Team",
  },
} as const;

export const money = (cents: number) =>
  new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
    style: "currency",
  }).format(cents / 100);

/** A Stripe subscription status that means "the team may use the app". */
export const isPaid = (status: string | null | undefined) =>
  status === "active" || status === "trialing";
