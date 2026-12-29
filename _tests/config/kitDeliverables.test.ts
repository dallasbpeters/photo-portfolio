import { describe, expect, it } from "vitest";
import { EMPTY_KIT, sanitizeKitDoc } from "../../config/brandKit";
import {
  byType,
  cleanKitDeliverables,
  deliverableFor,
  deliverableName,
  isStationeryDeliverable,
  stationeryKindOf,
} from "../../config/kitDeliverables";
import {
  alignChecklist,
  checklistStatus,
} from "../../config/proposalChecklist";

const flyer = { boardId: "b1", itemId: "f1", label: "Flyer cover" };
const poster = { boardId: "b1", itemId: "p1", label: "Poster" };

it("keeps good deliverables and drops the rest", () => {
  expect(
    cleanKitDeliverables([
      flyer,
      { ...flyer, label: "Flyer cover" },
      { boardId: "bad id!", itemId: "x", label: "Poster" },
      { boardId: "b2", itemId: "x", label: "   " },
      "nope",
      { boardId: "b2", itemId: "y", label: ` ${"x".repeat(80)}` },
    ])
  ).toEqual([flyer, { boardId: "b2", itemId: "y", label: "x".repeat(60) }]);
  expect(cleanKitDeliverables(undefined)).toEqual([]);
});

it("is part of the stored kit", () => {
  const doc = sanitizeKitDoc({ ...EMPTY_KIT, deliverables: [flyer, 3] });
  expect(doc.deliverables).toEqual([flyer]);
});

it("finds the deliverable a checklist line names", () => {
  expect(deliverableFor("Event flyers", [poster, flyer])).toBe(flyer);
  expect(deliverableFor("Poster design", [poster, flyer])).toBe(poster);
  expect(deliverableFor("Signage", [poster, flyer])).toBeNull();
  expect(
    deliverableFor("Social media posts", [{ ...flyer, label: "Social post" }])
      ?.label
  ).toBe("Social post");
});

it("groups deliverables by type, in order", () => {
  const second = { ...flyer, itemId: "f2" };
  expect(byType([flyer, poster, second])).toEqual([
    ["Flyer cover", [flyer, second]],
    ["Poster", [poster]],
  ]);
});

it("answers a checklist line with a deliverable of its type", () => {
  const items = alignChecklist({
    packages: [
      { id: "a", includes: ["Event flyer", "Signage"], recommended: true },
    ],
  });
  const status = checklistStatus(items, [], {
    deliverables: [flyer],
    parts: new Set(),
  });
  expect(status.items.map((s) => [s.item.label, s.present])).toEqual([
    ["Event flyer", true],
    ["Signage", false],
  ]);
});

describe("a deliverable's own name", () => {
  it("is kept beside its type, trimmed, and dropped when blank", () => {
    expect(
      cleanKitDeliverables([
        { boardId: "b", itemId: "i", label: "Flyer cover", name: "  Spring  " },
        { boardId: "b", itemId: "j", label: "Poster", name: "   " },
      ])
    ).toEqual([
      { boardId: "b", itemId: "i", label: "Flyer cover", name: "Spring" },
      { boardId: "b", itemId: "j", label: "Poster" },
    ]);
    expect(deliverableName({ label: "Poster" })).toBe("Poster");
    expect(deliverableName({ label: "Poster", name: "Gala" })).toBe("Gala");
  });
});

describe("envelopes", () => {
  it("are stationery of their own kind", () => {
    expect(isStationeryDeliverable({ label: "Envelope" })).toBe(true);
    expect(stationeryKindOf("DL Envelopes")).toBe("envelope");
    expect(stationeryKindOf("Letterhead")).toBe("letterhead");
    expect(stationeryKindOf("Business card")).toBe("card");
  });
});
