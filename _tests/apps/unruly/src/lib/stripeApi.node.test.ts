import { createHmac } from "node:crypto";
import { expect, it } from "vitest";
import {
  cleanPricing,
  isPaid,
  money,
} from "../../../../../apps/unruly/src/lib/pricing";
import {
  formOf,
  stripeSigned,
} from "../../../../../apps/unruly/src/lib/stripeApi";

/** Stripe's form encoding, its webhook signature, and the plan helpers. */

it("writes nested params the way Stripe reads them", () => {
  const form = formOf({
    line_items: [
      {
        price_data: { recurring: { interval: "month" }, unit_amount: 3900 },
        quantity: 3,
      },
    ],
    mode: "subscription",
    skipped: undefined,
  });
  expect(form.get("mode")).toBe("subscription");
  expect(form.get("line_items[0][quantity]")).toBe("3");
  expect(form.get("line_items[0][price_data][unit_amount]")).toBe("3900");
  expect(form.get("line_items[0][price_data][recurring][interval]")).toBe(
    "month"
  );
  expect(form.has("skipped")).toBe(false);
});

const SECRET = "whsec_test";
const BODY = '{"type":"customer.subscription.updated"}';
const NOW = 1_800_000_000;
const signed = (time: number, body = BODY, secret = SECRET) =>
  `t=${time},v1=${createHmac("sha256", secret).update(`${time}.${body}`).digest("hex")}`;

it("accepts Stripe's signature on the exact body", () => {
  expect(stripeSigned(signed(NOW), BODY, SECRET, NOW)).toBe(true);
});

it("refuses a changed body, another secret, an old event, or no header", () => {
  expect(stripeSigned(signed(NOW), `${BODY} `, SECRET, NOW)).toBe(false);
  expect(
    stripeSigned(signed(NOW, BODY, "whsec_other"), BODY, SECRET, NOW)
  ).toBe(false);
  expect(stripeSigned(signed(NOW - 3600), BODY, SECRET, NOW)).toBe(false);
  expect(stripeSigned(null, BODY, SECRET, NOW)).toBe(false);
  expect(stripeSigned(signed(NOW), BODY, "", NOW)).toBe(false);
});

it("counts a trial and an active plan as paid, nothing else", () => {
  expect(isPaid("trialing")).toBe(true);
  expect(isPaid("active")).toBe(true);
  expect(isPaid("past_due")).toBe(false);
  expect(isPaid(null)).toBe(false);
  expect(money(3900)).toBe("$39");
  expect(money(3950)).toBe("$39.50");
});

it("fills every pricing gap from the defaults", () => {
  const pricing = cleanPricing(null);
  expect(pricing.team.seatCents).toBe(3900);
  expect(pricing.team.currency).toBe("usd");
  expect(pricing.enterprise.shown).toBe(true);
});

it("keeps what an admin set, and refuses what can't be charged", () => {
  const pricing = cleanPricing({
    enterprise: { contactEmail: "not an email", features: ["A", " ", "B"] },
    page: { headline: "Pay per author." },
    team: {
      currency: "eur",
      interval: "year",
      seatCents: 10,
      trialDays: 400,
    },
  });
  expect(pricing.page.headline).toBe("Pay per author.");
  expect(pricing.team.currency).toBe("eur");
  expect(pricing.team.interval).toBe("year");
  expect(pricing.team.seatCents).toBe(3900);
  expect(pricing.team.trialDays).toBe(14);
  expect(pricing.enterprise.contactEmail).toBe("");
  expect(pricing.enterprise.features).toEqual(["A", "B"]);
  expect(cleanPricing({ team: { currency: "btc" } }).team.currency).toBe("usd");
  expect(money(3900, "eur")).toBe("€39");
});
