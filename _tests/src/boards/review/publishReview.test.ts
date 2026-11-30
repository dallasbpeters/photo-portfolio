import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReviewScreen } from "../../../../config/review.js";
import type { BoardItem } from "../../../../src/types";

const get = vi.fn();
const list = vi.fn(
  async (): Promise<{ boardId: string; slug: string }[]> => []
);
const create = vi.fn(async (input: unknown) => input);
const update = vi.fn(async (_slug: string, input: unknown) => input);
vi.mock("../../../../src/services/reviewService", () => ({
  reviewsApi: { create, get, list, update },
}));

const { browserScreens, mergeScreens, publishBoardReview, reviewSlugFor } =
  await import("../../../../src/boards/review/publishReview");

const browser = (
  id: string,
  x: number,
  y: number,
  captured = true
): BoardItem =>
  ({
    config: {
      ...(captured
        ? {
            captureHeight: 900,
            captureUrl: `https://blob.example.com/${id}.png`,
            captureWidth: 1440,
          }
        : {}),
      marks: [
        {
          id: `${id}-m`,
          kind: "box",
          points: [
            [0, 0],
            [0.5, 0.5],
          ],
        },
      ],
      notes: [
        { body: "", id: `${id}-n`, kind: "issue", title: id, x: 0.2, y: 0.2 },
      ],
      pageUrl: `https://app.example.com/${id}`,
      title: `Page ${id}`,
    },
    id,
    kind: "op",
    nodeType: "browser",
    x,
    y,
  }) as unknown as BoardItem;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("browserScreens", () => {
  it("takes captured browser nodes only, in reading order, with their markup and notes", () => {
    const screens = browserScreens([
      browser("c", 0, 900),
      browser("b", 900, 20),
      browser("a", 0, 0),
      browser("empty", 400, 400, false),
      { id: "photo", kind: "photo", x: 0, y: 0 } as BoardItem,
    ]);
    expect(screens.map((s) => s.id)).toEqual(["a", "b", "c"]);
    expect(screens[0]).toMatchObject({
      image: {
        height: 900,
        url: "https://blob.example.com/a.png",
        width: 1440,
      },
      sourceUrl: "https://app.example.com/a",
      title: "Page a",
    });
    expect(screens[0]?.pins[0]?.title).toBe("a");
    expect(screens[0]?.marks).toHaveLength(1);
  });

  it("keeps a paragraph written for the screen in the review editor", () => {
    const [screen] = browserScreens(
      [browser("a", 0, 0)],
      [{ id: "a", note: "Written in the editor" } as ReviewScreen]
    );
    expect(screen?.note).toBe("Written in the editor");
  });
});

describe("mergeScreens", () => {
  it("puts the board's screens first and keeps ones added in the editor", () => {
    const merged = mergeScreens(
      [
        { id: "manual" } as ReviewScreen,
        { id: "a", title: "old" } as ReviewScreen,
      ],
      [{ id: "a", title: "new" } as ReviewScreen]
    );
    expect(merged.map((s) => [s.id, s.title])).toEqual([
      ["a", "new"],
      ["manual", undefined],
    ]);
  });
});

describe("publishBoardReview", () => {
  const board = { id: "b1", slug: "Pretext Audit!", title: "Pretext" };

  it("names the review after the board", () => {
    expect(reviewSlugFor(board)).toBe("pretext-audit-review");
  });

  it("creates the review, published, with a password when one is given", async () => {
    get.mockRejectedValue(new Error("Review not found"));
    await publishBoardReview({
      board,
      clientName: "Vin",
      items: [browser("a", 0, 0)],
      password: "open sesame",
      title: "",
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        clientName: "Vin",
        password: "open sesame",
        slug: "pretext-audit-review",
        status: "published",
        title: "Pretext review",
      })
    );
  });

  it("updates the same review, keeping what was written there, and leaves the password alone", async () => {
    get.mockResolvedValue({
      clientName: "Vin",
      doc: {
        closing: "",
        intro: "Hello",
        screens: [{ id: "manual" }],
        sections: [],
        summary: "Findings",
      },
      title: "Pretext audit",
    });
    await publishBoardReview({
      board,
      clientName: "",
      items: [browser("a", 0, 0)],
      title: "",
    });
    const [slug, input] = update.mock.calls[0] as [
      string,
      Record<string, unknown>,
    ];
    expect(slug).toBe("pretext-audit-review");
    expect(input).not.toHaveProperty("password");
    expect(input).toMatchObject({ clientName: "Vin", title: "Pretext audit" });
    const doc = input.doc as { intro: string; screens: { id: string }[] };
    expect(doc.intro).toBe("Hello");
    expect(doc.screens.map((s) => s.id)).toEqual(["a", "manual"]);
  });

  it("records the link to the board on the review it creates", async () => {
    get.mockRejectedValue(new Error("Review not found"));
    await publishBoardReview({
      board,
      clientName: "",
      items: [browser("a", 0, 0)],
      title: "",
    });
    const input = create.mock.calls[0]?.[0] as { doc: { boardId: string } };
    expect(input.doc.boardId).toBe("b1");
  });

  it("publishes to the review the board is linked to, back onto its own screens", async () => {
    list.mockResolvedValue([
      { boardId: "other", slug: "someone-else" },
      { boardId: "b1", slug: "client-site-review" },
    ]);
    get.mockResolvedValue({
      clientName: "Vin",
      doc: {
        boardId: "b1",
        closing: "",
        intro: "",
        screens: [{ id: "from-review", note: "Kept" }],
        sections: [],
        summary: "",
      },
      title: "Client site",
    });
    const sent = browser("node-1", 0, 0);
    (sent.config as Record<string, unknown>).reviewScreenId = "from-review";
    await publishBoardReview({
      board,
      clientName: "",
      items: [sent],
      title: "",
    });
    const [slug, input] = update.mock.calls[0] as [
      string,
      { doc: { screens: { id: string; note: string }[] } },
    ];
    expect(get).toHaveBeenCalledWith("client-site-review");
    expect(slug).toBe("client-site-review");
    // The node updates the screen it was sent from, not a new one.
    expect(input.doc.screens.map((s) => [s.id, s.note])).toEqual([
      ["from-review", "Kept"],
    ]);
  });
});
