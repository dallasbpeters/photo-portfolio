import { describe, expect, it } from "vitest";
import type { PrintFile } from "../../config/printers";
import {
  designName,
  RANGE_ID,
  rangeProducts,
  rangeSkus,
  shownName,
} from "../../config/printRange";

const BOARD = "dabdd412-eccc-4d44-925d-4f8c1e344048";
let n = 0;

const file = (
  name: string,
  widthIn: number,
  heightIn: number,
  extra: Partial<PrintFile> = {}
): PrintFile => {
  n += 1;
  return {
    bleedIn: 0.125,
    design: "d",
    heightIn,
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    name,
    pages: 1,
    source: `${BOARD}:frame-${n}`,
    updatedAt: `2026-12-${String(n).padStart(2, "0")}T00:00:00.000Z`,
    url: "https://x.public.blob.vercel-storage.com/print-files/k/a.pdf",
    widthIn,
    ...extra,
  };
};

describe("designName", () => {
  it("drops the print size and the stationery kind", () => {
    expect(designName(file("Business card-Print 3.35 2.17 in.pdf", 1, 1))).toBe(
      "Business card"
    );
    expect(
      designName(
        file("card-Business card.pdf", 1, 1, { source: "stationery:abc" })
      )
    ).toBe("Business card");
  });
});

describe("rangeProducts", () => {
  it("prints each card with the back it was paired with", () => {
    const sky = file("Business Card 3 Back-Print.pdf", 3.35, 2.17);
    const a = file("Business card-Print.pdf", 3.35, 2.17);
    const b = file("Business card-Print.pdf", 3.35, 2.17);
    const c = file("Business card-Print.pdf", 3.35, 2.17);
    const gone = `${BOARD}:no-print-file-yet`;
    const pairs = new Map([
      [a.source, sky.source],
      [b.source, c.source],
      [`${BOARD}:other`, gone],
    ]);
    const cards = rangeProducts([sky, a, b, c], pairs);
    const backOf = (front: PrintFile) =>
      cards
        .find((p) => p.assets[0]?.fileId === front.id)
        ?.assets.find((x) => x.printArea === "back")?.fileId;
    expect(cards).toHaveLength(2);
    expect(backOf(a)).toBe(sky.id);
    expect(backOf(b)).toBe(c.id);
  });

  it("prints a paired front one-sided while its back has no file", () => {
    const sky = file("Business Card 3 Back-Print.pdf", 3.35, 2.17);
    const a = file("Business card-Print.pdf", 3.35, 2.17);
    const pairs = new Map([[a.source, `${BOARD}:no-file`]]);
    const [card] = rangeProducts([sky, a], pairs);
    expect(card.assets).toEqual([{ fileId: a.id, printArea: "default" }]);
  });

  it("shows a DL envelope with its back, and no printer code", () => {
    const front = file("Envelope-Print.pdf", 8.66, 4.33, {
      source: `${BOARD}:envelope-a`,
    });
    const back = file("Envelope-Print.pdf", 8.66, 4.33, {
      source: `${BOARD}:envelope-b`,
    });
    const products = rangeProducts([front, back]);
    expect(products).toHaveLength(1);
    const [envelope] = products;
    expect(envelope.label).toBe("Envelopes");
    expect(envelope.mockup).toBe("envelope");
    expect(envelope.sku).toBe("");
    expect(envelope.assets).toEqual([
      { fileId: front.id, printArea: "default" },
      { fileId: back.id, printArea: "back" },
    ]);
  });

  it("prints a business card with its own back, two-sided", () => {
    const front = file("Business card-Print.pdf", 3.35, 2.17);
    const back = file("Business card Back-Print.pdf", 3.35, 2.17);
    const [card] = rangeProducts([front, back]);
    expect(card.label).toBe("Business cards");
    expect(card.sku).toBe("cards_pf_bd_pt_350-gsm-coated-silk_cl_4-4_hor");
    expect(card.assets).toEqual([
      { fileId: front.id, printArea: "default" },
      { fileId: back.id, printArea: "back" },
    ]);
    expect(card.id).toMatch(RANGE_ID);
  });

  it("never puts a wide back on a tall card", () => {
    const [card] = rangeProducts([
      file("Business card-Print.pdf", 2.17, 3.35),
      file("Business card Back-Print.pdf", 3.35, 2.17),
    ]);
    expect(card.assets).toHaveLength(1);
  });

  it("prints one side when the design has no back", () => {
    const [card] = rangeProducts([file("Business card-Print.pdf", 2.17, 3.35)]);
    expect(card.sku).toBe("cards_pf_bd_pt_300-gsm-coated-silk_cl_4-0_ver");
  });

  it("makes two cards with one name on one board one two-sided card", () => {
    const a = file("Business card-Print.pdf", 2.17, 3.35);
    const b = file("Business card-Print.pdf", 2.17, 3.35);
    const products = rangeProducts([a, b]);
    expect(products).toHaveLength(1);
    expect(products[0]?.sku).toBe(
      "cards_pf_bd_pt_350-gsm-coated-silk_cl_4-4_ver"
    );
    expect(products[0]?.assets).toEqual([
      { fileId: a.id, printArea: "default" },
      { fileId: b.id, printArea: "back" },
    ]);
  });

  it("leaves three cards with one name as three cards", () => {
    const products = rangeProducts([
      file("Business card-Print.pdf", 2.17, 3.35),
      file("Business card-Print.pdf", 2.17, 3.35),
      file("Business card-Print.pdf", 2.17, 3.35),
    ]);
    expect(products.map((p) => p.assets.length)).toEqual([1, 1, 1]);
  });

  it("never pairs two flyers with one name", () => {
    expect(
      rangeProducts([
        file("Spring sale-Print.pdf", 8.27, 11.69),
        file("Spring sale-Print.pdf", 8.27, 11.69),
      ])
    ).toHaveLength(2);
  });

  it("prints both pages of a two-page file on one two-sided product", () => {
    const [card] = rangeProducts([
      file("card-Business card.pdf", 3.5, 2, {
        pages: 2,
        source: "stationery:a",
      }),
    ]);
    expect(card.sku).toBe("cards_pf_bx_pt_350-gsm-coated-silk_cl_4-4_hor");
    expect(card.assets).toHaveLength(1);
  });

  it("tells a letterhead from an A4 flyer by its name", () => {
    const products = rangeProducts([
      file("Letterhead-Print.pdf", 8.27, 11.69),
      file("Spring sale-Print.pdf", 8.27, 11.69),
    ]);
    expect(products.map((p) => [p.group, p.label])).toEqual([
      ["stationery", "Letterhead"],
      ["marketing", "Flyers"],
    ]);
  });

  it("shows only designs that fit a product", () => {
    expect(rangeProducts([file("Envelope-Print.pdf", 7.02, 3.31)])).toEqual([]);
  });

  it("shows every design, numbering ones with the same name", () => {
    const labels = rangeProducts([
      file("Poster-Print.pdf", 16, 20),
      file("Poster-Print.pdf", 16, 20),
      file("Poster-Print.pdf", 16, 20),
    ]).map((p) => p.label);
    expect(labels).toEqual(["Posters 1", "Posters 2", "Posters 3"]);
  });

  it("names two designs of one product apart", () => {
    const labels = rangeProducts([
      file("Business card-Print.pdf", 3.35, 2.17),
      file("Jo Smith-Print.pdf", 3.35, 2.17),
    ]).map((p) => p.label);
    expect(labels.toSorted()).toEqual([
      "Business cards",
      "Business cards · Jo Smith",
    ]);
  });
});

describe("shownName", () => {
  it("keeps only the frame's own name", () => {
    const named = (name: string) => shownName(file(name, 1, 1));
    expect(named("Business card-Business Card 2 Front-d9f34c5a.pdf")).toBe(
      "Business Card 2"
    );
    expect(named("Business card-Business Card 1 - Front.pdf")).toBe(
      "Business Card 1"
    );
    expect(named("Letterhead-Viaskai Letterhead 3-d45af7de.pdf")).toBe(
      "Viaskai Letterhead 3"
    );
    expect(named("Poster-Manuscript 18 24 in 5400 7200.pdf")).toBe(
      "Manuscript"
    );
  });

  it("names card tiles by their design, not twice", () => {
    const labels = rangeProducts([
      file("Business card-Business Card 2 Front-d9f34c5a.pdf", 3.35, 2.17),
      file("Business card-Business Card 3 Front-ce122e86.pdf", 3.35, 2.17),
    ]).map((p) => p.label);
    expect(labels).toEqual(["Business card 2", "Business card 3"]);
  });
});

describe("rangeSkus", () => {
  it("lists every code with its orientation filled in", () => {
    const skus = rangeSkus();
    expect(skus.length).toBeGreaterThan(50);
    expect(skus.every((s) => !s.includes("{o}"))).toBe(true);
  });
});
