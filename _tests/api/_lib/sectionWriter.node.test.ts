import { expect, it } from "vitest";
import {
  parseTexts,
  readSectionRequest,
  sectionPrompt,
} from "../../../api/_lib/sectionWriter.js";
import { EMPTY_KIT } from "../../../config/brandKit.js";

const request = readSectionRequest({
  after: ["Contact: Say hello"],
  before: ["Work: Weddings and portraits", 3],
  design: "Pricing",
  note: "three packages",
  page: { title: "Weddings" },
  words: [
    { role: "heading", text: "Pick a plan" },
    { role: "button", text: "Get started" },
  ],
});

it("reads a request, and refuses one with no words", () => {
  expect(request?.before).toEqual(["Work: Weddings and portraits"]);
  expect(request?.words).toHaveLength(2);
  expect(readSectionRequest({ words: [] })).toBeNull();
});

it("gives Claude the brand, the page, the sections around it and the words in order", () => {
  if (!request) {
    throw new Error("A request");
  }
  const doc = {
    ...EMPTY_KIT,
    guidelines: {
      ...EMPTY_KIT.guidelines,
      audience: "Couples planning a small wedding",
      positioning: "Quiet, honest wedding photography",
    },
  };
  const prompt = sectionPrompt(doc, request);
  expect(prompt).toContain("Quiet, honest wedding photography");
  expect(prompt).toContain("Couples planning a small wedding");
  expect(prompt).toContain("Page: Weddings");
  expect(prompt).toContain("- Work: Weddings and portraits");
  expect(prompt).toContain("- Contact: Say hello");
  expect(prompt).toContain('1. [heading] "Pick a plan"');
  expect(prompt).toContain('2. [button] "Get started"');
  expect(prompt).toContain("three packages");
  expect(sectionPrompt(null, request)).toContain("no brand kit");
});

it("takes the texts only when there is one for each word", () => {
  expect(parseTexts('Here: {"texts":["A","B"]}', 2)).toEqual(["A", "B"]);
  expect(parseTexts('{"texts":["A"]}', 2)).toBeNull();
  expect(parseTexts("no json", 2)).toBeNull();
});
