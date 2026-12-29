import { describe, expect, it } from "vitest";
import type { PrintFile } from "../../config/printers";
import { mockupPlanOf, printSidesOf } from "../../config/printMockupPlan";

const KEPT_AT =
  /^https:\/\/x\.public\.blob\.vercel-storage\.com\/print-mockups\/k\/[0-9a-f]{16}\.jpg$/;

const file = (over: Partial<PrintFile>): PrintFile => ({
  bleedIn: 0.125,
  design: "",
  heightIn: 2,
  id: "f1",
  name: "card.pdf",
  pages: 1,
  source: "b:f",
  updatedAt: "2026-12-28T00:00:00.000Z",
  url: "https://x.public.blob.vercel-storage.com/print-files/k/card.pdf",
  widthIn: 3.5,
  ...over,
});

const product = (assets: { fileId: string; printArea: string }[]) => ({
  assets,
  mockup: "cards" as const,
  sku: "cards",
});

describe("printSidesOf", () => {
  it("takes the back from the second page of a two-page file", () => {
    const both = file({ pages: 2 });
    expect(
      printSidesOf(product([{ fileId: "f1", printArea: "default" }]), [both])
    ).toEqual([
      { file: both, page: 1 },
      { file: both, page: 2 },
    ]);
  });

  it("takes the back from its own file when there is one", () => {
    const front = file({});
    const back = file({ id: "f2", name: "back.pdf" });
    const sides = printSidesOf(
      product([
        { fileId: "f1", printArea: "default" },
        { fileId: "f2", printArea: "back" },
      ]),
      [front, back]
    );
    expect(sides.map((s) => [s.file.id, s.page])).toEqual([
      ["f1", 1],
      ["f2", 1],
    ]);
  });

  it("shows one side for a one-page file", () => {
    expect(
      printSidesOf(product([{ fileId: "f1", printArea: "default" }]), [
        file({}),
      ])
    ).toHaveLength(1);
  });
});

describe("mockupPlanOf", () => {
  const one = product([{ fileId: "f1", printArea: "default" }]);

  it("gives the same address for the same files", () => {
    const a = mockupPlanOf("k", one, [file({})]);
    const b = mockupPlanOf("k", one, [file({})]);
    expect(a?.url).toBe(b?.url);
    expect(a?.url).toMatch(KEPT_AT);
  });

  it("gives a new address when a file changes", () => {
    const a = mockupPlanOf("k", one, [file({})]);
    const b = mockupPlanOf("k", one, [
      file({ updatedAt: "2026-12-29T00:00:00.000Z" }),
    ]);
    expect(a?.path).not.toBe(b?.path);
  });

  it("has no plan without a file", () => {
    expect(mockupPlanOf("k", one, [])).toBeNull();
  });
});
