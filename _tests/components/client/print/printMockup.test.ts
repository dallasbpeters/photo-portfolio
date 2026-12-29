import { describe, expect, it } from "vitest";
import {
  closestTemplate,
  mockupKindFor,
} from "../../../../config/printMockupPlan";
import { trimRect } from "../../../../config/printTrim";

describe("trimRect", () => {
  it("cuts the bleed and crop marks off, leaving the trim in the middle", () => {
    // A 3.5 × 2 in card with 0.125 in bleed and 0.25 in marks each side.
    const page = { height: (2 + 0.75) * 72, width: (3.5 + 0.75) * 72 };
    expect(trimRect(page, { heightIn: 2, widthIn: 3.5 })).toEqual({
      height: 144,
      left: 27,
      top: 27,
      width: 252,
    });
  });

  it("keeps the whole page when the file has no size", () => {
    const page = { height: 300, width: 200 };
    expect(trimRect(page, { heightIn: null, widthIn: null })).toEqual({
      height: 300,
      left: 0,
      top: 0,
      width: 200,
    });
  });

  it("keeps the whole page when the size is bigger than the page", () => {
    const page = { height: 100, width: 100 };
    expect(trimRect(page, { heightIn: 5, widthIn: 5 }).width).toBe(100);
  });
});

describe("mockupKindFor", () => {
  const product = { sku: "cards_pf_bb_pt_350-gsm" };

  it("shows a business card as a stack of cards", () => {
    expect(mockupKindFor(product, { heightIn: 2, widthIn: 3.5 })).toBe("cards");
    expect(mockupKindFor(product, { heightIn: 3.35, widthIn: 2.17 })).toBe(
      "cards"
    );
  });

  it("shows a page-sized sheet as a letterhead", () => {
    expect(mockupKindFor(product, { heightIn: 11.69, widthIn: 8.27 })).toBe(
      "letterhead"
    );
    expect(mockupKindFor(product, { heightIn: 11, widthIn: 8.5 })).toBe(
      "letterhead"
    );
  });

  it("shows a small flat print as a card and a big one as a poster", () => {
    expect(mockupKindFor(product, { heightIn: 7, widthIn: 5 })).toBe("card");
    expect(mockupKindFor(product, { heightIn: 24, widthIn: 18 })).toBe(
      "poster"
    );
  });

  it("shows a framed product in its frame", () => {
    expect(
      mockupKindFor(
        { sku: "GLOBAL-CFP-16X20-FRA" },
        { heightIn: 20, widthIn: 16 }
      )
    ).toBe("framed");
  });
});

describe("closestTemplate", () => {
  // The business-card photos: a 3.5 × 2 in stack and an 85 × 55 mm one.
  const cards = [1.7986, 1.5446];

  it("puts an 85 × 55 mm card on the 85 × 55 photo, either way up", () => {
    expect(closestTemplate(cards, 850, 550)).toBe(1);
    expect(closestTemplate(cards, 550, 850)).toBe(1);
  });

  it("puts a 3.5 × 2 in card on the 3.5 × 2 photo", () => {
    expect(closestTemplate(cards, 1050, 600)).toBe(0);
  });

  it("puts US Letter on the Letter sheet and A4 on the A4 one", () => {
    const sheets = [210 / 297, 8.5 / 11];
    expect(closestTemplate(sheets, 2550, 3300)).toBe(1);
    expect(closestTemplate(sheets, 2480, 3508)).toBe(0);
  });

  it("puts a tall card on the tall photo, when there is one", () => {
    const withTall = [...cards, 0.5716];
    expect(closestTemplate(withTall, 550, 850)).toBe(2);
    expect(closestTemplate(withTall, 850, 550)).toBe(1);
  });

  it("falls back to the first photo for a picture with no size", () => {
    expect(closestTemplate(cards, 0, 0)).toBe(0);
  });
});
