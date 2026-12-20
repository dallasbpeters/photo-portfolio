import { expect, it } from "vitest";
import { sanitizeProposalDoc } from "../../config/proposal";
import {
  alignChecklist,
  checklistStatus,
  cleanChecklist,
  promisedLines,
  toChecklist,
} from "../../config/proposalChecklist";

const pack = (id: string, includes: string[], recommended = false) => ({
  id,
  includes,
  recommended,
});

it("reads the lines from the option the client took, else the one led with", () => {
  const packages = [
    pack("a", ["Audit"]),
    pack("b", ["Business cards", " Letterhead ", ""], true),
  ];
  expect(promisedLines({ packages })).toEqual(["Business cards", "Letterhead"]);
  expect(promisedLines({ packages }, "a")).toEqual(["Audit"]);
  expect(promisedLines({ packages: [pack("a", ["Audit"])] })).toEqual([
    "Audit",
  ]);
  expect(promisedLines({ packages: [] })).toEqual([]);
});

it("keeps a line's saved state under the proposal's own wording and order", () => {
  const aligned = alignChecklist({
    checklist: [
      { done: false, id: "x", label: "My own line", postTypes: [] },
      { done: true, id: "y", label: "business  CARDS", postTypes: [] },
    ],
    packages: [pack("a", ["Business Cards", "Letterhead"])],
  });
  expect(aligned).toEqual([
    {
      done: true,
      fromProposal: true,
      id: "y",
      label: "Business Cards",
      postTypes: [],
    },
    {
      done: false,
      fromProposal: true,
      id: "line-1",
      label: "Letterhead",
      postTypes: [],
    },
    {
      done: false,
      fromProposal: false,
      id: "x",
      label: "My own line",
      postTypes: [],
    },
  ]);
});

it("counts a social line by its post types and any other line by its tick", () => {
  const aligned = alignChecklist({
    checklist: [
      {
        done: true,
        id: "s",
        label: "Social Media Assets",
        postTypes: ["instagram-post", "linkedin-post"],
      },
      { done: true, id: "c", label: "Business Cards", postTypes: [] },
    ],
    packages: [
      pack("a", ["Social Media Assets", "Business Cards", "Letterhead"]),
    ],
  });
  const partly = checklistStatus(aligned, ["instagram-post"]);
  expect(partly.items.map((s) => s.present)).toEqual([false, true, false]);
  expect(partly.missing).toBe(2);
  expect(partly.missingPostTypes).toEqual(["linkedin-post"]);
  expect(partly.items[0].postTypes).toEqual([
    { label: "Instagram · Post", platform: "instagram-post", present: true },
    { label: "LinkedIn · Post", platform: "linkedin-post", present: false },
  ]);

  const all = checklistStatus(aligned, ["instagram-post", "linkedin-post"]);
  expect(all.items[0].present).toBe(true);
  expect(all.missing).toBe(1);
  expect(all.missingPostTypes).toEqual([]);
});

it("drops what is not a line, a platform or a first copy", () => {
  expect(
    cleanChecklist([
      {
        done: "yes",
        id: "a b!",
        label: "  Deck  ",
        postTypes: ["x-post", "nope", "x-post"],
      },
      { label: "deck" },
      { label: "   " },
      "Letterhead",
      { done: true, label: "Letterhead" },
    ])
  ).toEqual([
    { done: false, id: "ab", label: "Deck", postTypes: ["x-post"] },
    { done: true, id: "check-4", label: "Letterhead", postTypes: [] },
  ]);
  expect(cleanChecklist("no")).toEqual([]);
});

it("leaves a proposal with no checklist exactly as it was", () => {
  expect("checklist" in sanitizeProposalDoc({})).toBe(false);
  expect("checklist" in sanitizeProposalDoc({ checklist: [] })).toBe(false);
  const kept = sanitizeProposalDoc({
    checklist: [{ done: true, id: "a", label: "Deck", postTypes: [] }],
  });
  expect(kept.checklist).toEqual([
    { done: true, id: "a", label: "Deck", postTypes: [] },
  ]);
});

it("stores the state without where a line came from", () => {
  expect(
    toChecklist([
      { done: true, fromProposal: true, id: "a", label: "Deck", postTypes: [] },
    ])
  ).toEqual([{ done: true, id: "a", label: "Deck", postTypes: [] }]);
});
