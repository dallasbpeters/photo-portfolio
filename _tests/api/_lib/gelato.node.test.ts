import { describe, expect, it } from "vitest";
import {
  gelatoProductOf,
  gelatoQuotesOf,
  stageOf,
} from "../../../api/_lib/gelato.js";

describe("Gelato answers", () => {
  it("gives a two-sided card a back to print, and its size", () => {
    const product = gelatoProductOf(
      {
        attributes: {
          CoatingType: "none",
          ColorType: "4-4",
          PaperType: "350-gsm-coated-silk",
          ProductStatus: "activated",
        },
        dimensions: {
          Height: { measureUnit: "mm", value: "55" },
          Width: { measureUnit: "mm", value: "85" },
        },
        productUid: "cards_pf_bc_pt_350-gsm-coated-silk_cl_4-4_hor",
      },
      "x"
    );
    expect(product.printAreas).toEqual([
      { name: "default", required: true },
      { name: "back", required: false },
    ]);
    expect(product.size).toEqual({ height: 55, units: "mm", width: 85 });
    expect(product.description).toBe(
      "ColorType 4-4 · PaperType 350-gsm-coated-silk"
    );
    expect(product.attributes).toEqual({});
  });

  it("gives a one-sided letterhead only a front", () => {
    expect(
      gelatoProductOf({ attributes: { ColorType: "4-0" } }, "lh").printAreas
    ).toEqual([{ name: "default", required: true }]);
  });

  it("offers the cheapest standard and express delivery", () => {
    const quotes = gelatoQuotesOf({
      quotes: [
        {
          products: [{ currency: "USD", price: 22.44 }],
          shipmentMethods: [
            { price: 11.33, shipmentMethodUid: "ups", type: "normal" },
            { price: 5.79, shipmentMethodUid: "usps", type: "normal" },
            { price: 9.88, shipmentMethodUid: "prio", type: "express" },
            { price: null, shipmentMethodUid: "none", type: "normal" },
          ],
        },
      ],
    });
    expect(quotes).toEqual([
      {
        items: { amount: "22.44", currency: "USD" },
        method: "Express",
        shipping: { amount: "9.88", currency: "USD" },
        tax: null,
        total: { amount: "32.32", currency: "USD" },
      },
      {
        items: { amount: "22.44", currency: "USD" },
        method: "Standard",
        shipping: { amount: "5.79", currency: "USD" },
        tax: null,
        total: { amount: "28.23", currency: "USD" },
      },
    ]);
  });

  it("reads Gelato's status as the client area's stages", () => {
    expect(stageOf("in_production")).toBe("InProgress");
    expect(stageOf("shipped")).toBe("Complete");
    expect(stageOf("canceled")).toBe("Cancelled");
    expect(stageOf(undefined)).toBeNull();
  });
});
