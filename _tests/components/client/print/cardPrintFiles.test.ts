import { beforeEach, describe, expect, it, vi } from "vitest";

const made: { name: string; source: string; had: boolean }[] = [];
vi.mock("../../../../components/client/print/refreshPrintFiles", () => ({
  refreshPrintFile: (
    _kitId: string,
    file: { design?: string; name: string; source: string }
  ) => {
    made.push({
      had: Boolean(file.design),
      name: file.name,
      source: file.source,
    });
    // An existing file whose design is "same" is not made again.
    return Promise.resolve({
      blob: file.design === "same" ? null : new Blob(["pdf"]),
      file,
    });
  },
}));
vi.mock("../../../../services/clientBrandsApi", () => ({
  clientBrandsApi: {
    deck: () =>
      Promise.resolve({
        items: [
          { body: "Front", id: "frame-front-1", kind: "frame" },
          { body: "Back", id: "frame-back-22", kind: "frame" },
        ],
      }),
  },
}));

const { cardSourcesOf, makeCardFiles, missingCardSources, pairSources } =
  await import("../../../../components/client/print/cardPrintFiles");

const decks = [
  {
    boardId: "b",
    frameId: "frame-front-1",
    id: "front",
    kind: "card" as const,
    name: "Business card",
    pairedDeckId: "back",
  },
  {
    boardId: "b",
    frameId: "frame-back-22",
    id: "back",
    kind: "card" as const,
    name: "Business card",
  },
  { boardId: "b", id: "whole", kind: "card" as const, name: "Whole board" },
  {
    boardId: "b",
    frameId: "f9",
    id: "deck",
    kind: "slides" as const,
    name: "Pitch",
  },
];

beforeEach(() => {
  made.length = 0;
});

describe("cardPrintFiles", () => {
  it("prints each card frame, not whole-board cards or slides", () => {
    expect(cardSourcesOf(decks).map((one) => one.source)).toEqual([
      "b:frame-front-1",
      "b:frame-back-22",
    ]);
  });

  it("finds the sides with no print file", () => {
    const missing = missingCardSources(cardSourcesOf(decks), [
      { source: "b:frame-front-1" },
    ]);
    expect(missing.map((one) => one.deckId)).toEqual(["back"]);
  });

  it("makes a missing back and keeps an unchanged front", async () => {
    const files = [
      { design: "same", name: "front.pdf", source: "b:frame-front-1" },
    ] as never;
    const count = await makeCardFiles(
      "kit",
      pairSources(decks, "front", "back"),
      files
    );
    expect(count).toBe(1);
    expect(made).toEqual([
      { had: true, name: "front.pdf", source: "b:frame-front-1" },
      {
        had: false,
        name: "Business card-Back-frame-ba.pdf",
        source: "b:frame-back-22",
      },
    ]);
  });
});
