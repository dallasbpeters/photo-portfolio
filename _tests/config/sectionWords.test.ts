import { expect, it } from "vitest";
import { designedSection } from "../../config/sectionDesigns.js";
import { sectionLine, withWords, wordsOf } from "../../config/sectionWords.js";

const base = {
  anchor: "a",
  body: "",
  eyebrow: "",
  heading: "New section",
  href: "",
  id: "a",
  linkLabel: "",
  placement: "section" as const,
};

it("reads a section's words in order, its components' too, and writes them back in place", () => {
  const pricing = designedSection(base, "pricing", null);
  const words = wordsOf(pricing);
  expect(words[1]).toEqual({ role: "heading", text: "Pick a plan" });
  expect(words.length).toBeGreaterThan(3);
  const written = withWords(
    pricing,
    words.map((_, i) => `w${i}`)
  );
  expect(written.heading).toBe("w1");
  // The same structure: the same components, in the same layout.
  expect(written.slot?.layout).toBe(pricing.slot?.layout);
  expect(written.slot?.elements.map((e) => e.kind)).toEqual(
    pricing.slot?.elements.map((e) => e.kind)
  );
  // Read again, the words are the ones written, in the same order.
  expect(wordsOf(written).map((w) => w.text)).toEqual(
    words.map((_, i) => `w${i}`)
  );
});

it("asks for link text only when the section links somewhere", () => {
  expect(wordsOf(base).some((w) => w.role === "link text")).toBe(false);
  expect(
    wordsOf({ ...base, href: "#contact" }).some((w) => w.role === "link text")
  ).toBe(true);
});

it("keeps words it was given no answer for", () => {
  const contact = designedSection(base, "contact", null);
  const written = withWords(contact, ["", "Say hello"]);
  expect(written.heading).toBe("Say hello");
  expect(written.slot).toEqual(contact.slot);
});

it("sums up a neighbouring section in one line", () => {
  expect(
    sectionLine({ body: "Plans  start\n free.", heading: "Pricing" })
  ).toBe("Pricing: Plans start free.");
});
