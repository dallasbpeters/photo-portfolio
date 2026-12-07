/**
 * Everything about pricing, as an admin sets it on Billing: the plans, their
 * words, the price and how it is charged, and the Pricing page's own words.
 * Plain data, so the browser can edit it. `cleanPricing` checks whatever
 * was saved and fills anything missing from DEFAULT_PRICING, so a bad save
 * can never break the Pricing page or a checkout.
 */

export const CURRENCIES = ["usd", "eur", "gbp", "cad", "aud"] as const;
export type Currency = (typeof CURRENCIES)[number];
export const INTERVALS = ["month", "year"] as const;
export type Interval = (typeof INTERVALS)[number];

export interface PlanWords {
  blurb: string;
  /** The button on the Pricing page. */
  button: string;
  features: string[];
  name: string;
}

export interface Pricing {
  checkout: {
    /** Stripe works out tax (Stripe Tax must be on in Stripe). */
    automaticTax: boolean;
    collectAddress: boolean;
    promotionCodes: boolean;
    /** The line on the card statement and invoice. */
    productName: string;
  };
  enterprise: PlanWords & {
    /** Where "Ask about Enterprise" writes to. Empty hides the button. */
    contactEmail: string;
    priceLabel: string;
    priceNote: string;
    shown: boolean;
  };
  page: { eyebrow: string; headline: string; lede: string; note: string };
  team: PlanWords & {
    currency: Currency;
    interval: Interval;
    /** The fewest seats a team pays for. */
    minSeats: number;
    seatCents: number;
    trialDays: number;
    unit: string;
  };
}

export const DEFAULT_PRICING: Pricing = {
  checkout: {
    automaticTax: false,
    collectAddress: false,
    productName: "Unruly Authors Team, per author",
    promotionCodes: true,
  },
  enterprise: {
    blurb: "For a company that wants its own sources, rules and help.",
    button: "Ask about Enterprise",
    contactEmail: "",
    features: [
      "Everything in Team",
      "Your own story database, read directly",
      "A company-wide never-in-a-post list",
      "Voice set-up for every author, done with you",
      "Paid by invoice, yearly",
      "A named person to call",
    ],
    name: "Enterprise",
    priceLabel: "Talk to us",
    priceNote: "for a yearly price",
    shown: true,
  },
  page: {
    eyebrow: "Pricing",
    headline: "Pay for the people who post.",
    lede: "One price for each person with an account. Start with a free trial.",
    note: "Seats follow your team: add a person and the next bill is a little more, remove one and it is a little less. Cancel at any time from Billing.",
  },
  team: {
    blurb: "For a team of authors posting under their own names.",
    button: "Start the free trial",
    currency: "usd",
    features: [
      "The Wire every morning, with trust stamps",
      "The Desk: angles, drafts in your voice, checks",
      "LinkedIn preview of every post",
      "Review queue, with email to authors and admins",
      "Stories from a feed or a webhook",
      "Webhooks out, for your other tools",
    ],
    interval: "month",
    minSeats: 1,
    name: "Team",
    seatCents: 3900,
    trialDays: 14,
    unit: "per author",
  },
};

type Raw = Record<string, unknown>;
const isRaw = (v: unknown): v is Raw =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const text = (v: unknown, fallback: string, max = 300) =>
  typeof v === "string" ? v.trim().slice(0, max) : fallback;
const flag = (v: unknown, fallback: boolean) =>
  typeof v === "boolean" ? v : fallback;
const whole = (v: unknown, fallback: number, min: number, max: number) => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n >= min && n <= max
    ? n
    : fallback;
};
const oneOf = <T extends string>(
  v: unknown,
  list: readonly T[],
  fallback: T
) => ((list as readonly unknown[]).includes(v) ? (v as T) : fallback);
const lines = (v: unknown, fallback: string[]) =>
  Array.isArray(v)
    ? v
        .filter((l): l is string => typeof l === "string" && l.trim() !== "")
        .map((l) => l.trim().slice(0, 160))
        .slice(0, 12)
    : fallback;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const planWords = (raw: Raw, base: PlanWords): PlanWords => ({
  blurb: text(raw.blurb, base.blurb),
  button: text(raw.button, base.button, 60) || base.button,
  features: lines(raw.features, base.features),
  name: text(raw.name, base.name, 40) || base.name,
});

/** Whatever was saved, made safe: every field checked, gaps filled. */
export const cleanPricing = (value: unknown): Pricing => {
  const raw = isRaw(value) ? value : {};
  const d = DEFAULT_PRICING;
  const team = isRaw(raw.team) ? raw.team : {};
  const ent = isRaw(raw.enterprise) ? raw.enterprise : {};
  const page = isRaw(raw.page) ? raw.page : {};
  const checkout = isRaw(raw.checkout) ? raw.checkout : {};
  const contact = text(ent.contactEmail, d.enterprise.contactEmail, 200);
  return {
    checkout: {
      automaticTax: flag(checkout.automaticTax, d.checkout.automaticTax),
      collectAddress: flag(checkout.collectAddress, d.checkout.collectAddress),
      productName:
        text(checkout.productName, d.checkout.productName, 120) ||
        d.checkout.productName,
      promotionCodes: flag(checkout.promotionCodes, d.checkout.promotionCodes),
    },
    enterprise: {
      ...planWords(ent, d.enterprise),
      contactEmail: EMAIL.test(contact) ? contact : "",
      priceLabel: text(ent.priceLabel, d.enterprise.priceLabel, 40),
      priceNote: text(ent.priceNote, d.enterprise.priceNote, 80),
      shown: flag(ent.shown, d.enterprise.shown),
    },
    page: {
      eyebrow: text(page.eyebrow, d.page.eyebrow, 40),
      headline: text(page.headline, d.page.headline, 120) || d.page.headline,
      lede: text(page.lede, d.page.lede, 400),
      note: text(page.note, d.page.note, 600),
    },
    team: {
      ...planWords(team, d.team),
      currency: oneOf(team.currency, CURRENCIES, d.team.currency),
      interval: oneOf(team.interval, INTERVALS, d.team.interval),
      minSeats: whole(team.minSeats, d.team.minSeats, 1, 1000),
      // 50 cents is Stripe's smallest charge; 10,000 a seat is a typo.
      seatCents: whole(team.seatCents, d.team.seatCents, 50, 1_000_000),
      trialDays: whole(team.trialDays, d.team.trialDays, 0, 90),
      unit: text(team.unit, d.team.unit, 40),
    },
  };
};

export const money = (cents: number, currency: Currency = "usd") =>
  new Intl.NumberFormat("en-US", {
    currency: currency.toUpperCase(),
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
    style: "currency",
  }).format(cents / 100);

export const INTERVAL_WORD: Record<Interval, string> = {
  month: "a month",
  year: "a year",
};

/** A Stripe subscription status that means "the team may use the app". */
export const isPaid = (status: string | null | undefined) =>
  status === "active" || status === "trialing";
