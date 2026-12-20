import { expect, it } from "vitest";
import { EMPTY_KIT } from "../../config/brandKit";
import {
  cleanSource,
  guessKitPart,
  kitPartsOf,
} from "../../config/checklistSources";
import {
  alignChecklist,
  checklistStatus,
  cleanChecklist,
  toChecklist,
} from "../../config/proposalChecklist";

const pack = (includes: string[]) => [{ id: "a", includes, recommended: true }];

it("names the kit part a line's words point to", () => {
  expect(guessKitPart("Primary logo suite")).toBe("logos");
  expect(guessKitPart("Color palette")).toBe("palette");
  expect(guessKitPart("Typography system")).toBe("typefaces");
  expect(guessKitPart("Logo usage guidelines")).toBe("logos");
  expect(guessKitPart("Brand guidelines")).toBe("guidelinePages");
  expect(guessKitPart("Custom icon set")).toBe("icons");
  expect(guessKitPart("Business cards")).toBe("cards");
  expect(guessKitPart("Letterhead")).toBe("letterheads");
  expect(guessKitPart("Investor pitch deck")).toBe("slides");
  expect(guessKitPart("Social media cards")).toBe("socialPosts");
  expect(guessKitPart("Signage")).toBeNull();
});

it("finds the parts a kit has something in", () => {
  const parts = kitPartsOf({
    ...EMPTY_KIT,
    logos: [{} as never],
    palette: [{} as never],
    voice: "  ",
  });
  expect([...parts].sort()).toEqual(["logos", "palette"]);
});

it("ticks a line its kit part answers, and leaves the rest to a hand tick", () => {
  const items = alignChecklist({
    packages: pack(["Logo suite", "Color palette", "Signage"]),
  });
  const status = checklistStatus(items, [], { parts: new Set(["logos"]) });
  expect(
    status.items.map((s) => [s.item.label, s.present, s.answer.kind])
  ).toEqual([
    ["Logo suite", true, "kit"],
    ["Color palette", false, "kit"],
    ["Signage", false, "hand"],
  ]);
  expect(status.missing).toBe(2);
});

it("answers a line to its linked frame, missing once the frame is gone", () => {
  const source = {
    boardId: "b1",
    itemId: "f1",
    kind: "frame",
    label: "Card",
  } as const;
  const items = alignChecklist({
    checklist: [
      { done: false, id: "x", label: "Business cards", postTypes: [], source },
    ],
    packages: pack(["Business cards"]),
  });
  const here = checklistStatus(items, [], {
    board: { id: "b1", itemIds: new Set(["f1"]) },
  });
  expect(here.items[0]?.present).toBe(true);
  const gone = checklistStatus(items, [], {
    board: { id: "b1", itemIds: new Set() },
  });
  expect(gone.items[0]?.present).toBe(false);
  const elsewhere = checklistStatus(items, [], {
    board: { id: "b2", itemIds: new Set() },
  });
  expect(elsewhere.items[0]?.present).toBe(true);
});

it("lets a hand tick win over the guess when the line is set to manual", () => {
  const items = alignChecklist({
    checklist: [
      {
        done: false,
        id: "x",
        label: "Logo suite",
        postTypes: [],
        source: { kind: "manual" },
      },
    ],
    packages: pack(["Logo suite"]),
  });
  const status = checklistStatus(items, [], { parts: new Set(["logos"]) });
  expect(status.items[0]).toMatchObject({
    answer: { kind: "hand" },
    present: false,
  });
});

it("keeps a valid source through cleaning and saving, and drops a bad one", () => {
  expect(cleanSource({ kind: "kit", part: "nope" })).toBeUndefined();
  expect(
    cleanSource({ boardId: "", itemId: "f", kind: "frame" })
  ).toBeUndefined();
  const cleaned = cleanChecklist([
    { label: "Logo", source: { kind: "kit", part: "logos" } },
    { label: "Deck", source: { kind: "wat" } },
  ]);
  expect(cleaned[0]?.source).toEqual({ kind: "kit", part: "logos" });
  expect("source" in (cleaned[1] ?? {})).toBe(false);
  const saved = toChecklist(
    alignChecklist({ checklist: cleaned, packages: pack(["Logo", "Deck"]) })
  );
  expect(saved[0]?.source).toEqual({ kind: "kit", part: "logos" });
  expect("source" in (saved[1] ?? {})).toBe(false);
});

it("reads the brand's deliverables: designs and saved stationery", () => {
  const parts = kitPartsOf(EMPTY_KIT, {
    decks: [{ kind: "slides" }],
    stationery: [{ kind: "letterhead" }],
  });
  expect([...parts].sort()).toEqual(["letterheads", "slides", "stationery"]);
  expect(kitPartsOf(EMPTY_KIT).has("cards")).toBe(false);
});
