import { expect, it } from "vitest";
import {
  cardAtView,
  cardFieldAt,
  changeCardAt,
} from "../../../../src/boards/pages/stageCardWidth";

const card = {
  sectionTitle: "T",
  sectionTitleFont: { fontSize: 40, textAlign: "left" },
};

it("keeps desktop's Align when Center is picked in Phone view", () => {
  const next = changeCardAt(
    card,
    "sectionTitleFont",
    { fontSize: 40, textAlign: "center" },
    "phone"
  );
  expect(next.sectionAlignPhone).toBe("center");
  expect(next.sectionTitleFont).toEqual({ fontSize: 40, textAlign: "left" });
  expect(cardFieldAt(next, "sectionTitleFont", "phone")).toMatchObject({
    textAlign: "center",
  });
  expect(cardFieldAt(next, "sectionTitleFont", "desktop")).toMatchObject({
    textAlign: "left",
  });
});

it("changes desktop alone when Align is picked in Desktop view", () => {
  const phone = { ...card, sectionAlignPhone: "center" };
  const next = changeCardAt(
    phone,
    "sectionTitleFont",
    { fontSize: 40, textAlign: "right" },
    "desktop"
  );
  expect(next.sectionAlignPhone).toBe("center");
  expect(next.sectionTitleFont).toMatchObject({ textAlign: "right" });
});

it("keeps desktop's Align when another font setting changes on phone", () => {
  const phone = { ...card, sectionAlignPhone: "center" };
  const next = changeCardAt(
    phone,
    "sectionTitleFont",
    { fontSize: 52, textAlign: "center" },
    "phone"
  );
  expect(next.sectionTitleFont).toEqual({ fontSize: 52, textAlign: "left" });
  expect(next.sectionAlignPhone).toBe("center");
});

it("keeps Blocks across per width", () => {
  const desktop = changeCardAt(card, "sectionBlock", "center", "desktop");
  const phone = changeCardAt(desktop, "sectionBlock", "left", "phone");
  expect(phone.sectionBlock).toBe("center");
  expect(phone.sectionBlockPhone).toBe("left");
  expect(cardFieldAt(phone, "sectionBlock", "phone")).toBe("left");
  expect(cardFieldAt(phone, "sectionBlock", "tablet")).toBe("center");
});

it("draws a card as one view shows it, for the builder", () => {
  const phone = {
    ...card,
    sectionAlignPhone: "center",
    sectionBlock: "center",
    sectionBlockTablet: "left",
  };
  const drawn = cardAtView(phone, "phone");
  expect(drawn.sectionTitleFont).toMatchObject({ textAlign: "center" });
  expect(drawn.sectionBlock).toBe("left");
  expect(drawn.sectionAlignPhone).toBeUndefined();
  expect(cardAtView(phone, "desktop").sectionBlock).toBe("center");
});
