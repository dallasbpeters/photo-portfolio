import { describe, expect, it } from "vitest";
import { productOf, quotesOf } from "../../../api/_lib/prodigi.js";

describe("Prodigi answers", () => {
  it("reads a product's print areas, required first, and its options", () => {
    const product = productOf(
      {
        product: {
          attributes: { finish: ["matt", "gloss", 3] },
          description: "Business cards",
          printAreas: { back: { required: false }, front: { required: true } },
          productDimensions: { height: 55, units: "mm", width: 85 },
          sku: "BUS-CARD",
        },
      },
      "bus-card"
    );
    expect(product.printAreas).toEqual([
      { name: "front", required: true },
      { name: "back", required: false },
    ]);
    expect(product.attributes).toEqual({ finish: ["matt", "gloss"] });
    expect(product.size).toEqual({ height: 55, units: "mm", width: 85 });
    expect(product.sku).toBe("BUS-CARD");
  });

  it("gives a product with no print areas one default area", () => {
    expect(productOf({ product: {} }, "X").printAreas).toEqual([
      { name: "default", required: true },
    ]);
  });

  it("reads each shipping method's total", () => {
    expect(
      quotesOf({
        quotes: [
          {
            costSummary: {
              items: { amount: "10.00", currency: "GBP" },
              shipping: { amount: "4.50", currency: "GBP" },
              totalCost: { amount: "17.40", currency: "GBP" },
              totalTax: { amount: "2.90", currency: "GBP" },
            },
            shipmentMethod: "Standard",
          },
        ],
      })
    ).toEqual([
      {
        items: { amount: "10.00", currency: "GBP" },
        method: "Standard",
        shipping: { amount: "4.50", currency: "GBP" },
        tax: { amount: "2.90", currency: "GBP" },
        total: { amount: "17.40", currency: "GBP" },
      },
    ]);
  });
});
