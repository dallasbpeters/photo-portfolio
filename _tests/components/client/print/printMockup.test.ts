import { describe, expect, it } from "vitest";
import { mockupKindFor } from "../../../../components/client/print/printMockup";
import { trimRect } from "../../../../components/client/print/printPicture";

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
