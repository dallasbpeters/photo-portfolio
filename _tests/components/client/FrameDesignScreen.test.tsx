import "../../../index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { saveSvgEdit } from "../../../boards/io/svgEditEvents";
import { openSvgEditor } from "../../../boards/svgEditor/svgEditorEvents";
import {
  cardSidesOf,
  FrameDesignScreen,
  frameToOpen,
} from "../../../components/client/FrameDesignScreen";
import { EMPTY_KIT } from "../../../config/brandKit";
import {
  boardsApi,
  portfolioService,
} from "../../../services/portfolioService";
import type { Board, BoardItem } from "../../../types";

/**
 * A deliverable's design opens in the frame editor where it is listed, and
 * its changes save back to the frame on its board: no trip to the canvas.
 */

const base = {
  body: null,
  config: null,
  creditName: null,
  creditUrl: null,
  fontSize: null,
  imageUrl: null,
  nodeType: null,
  photoId: null,
  result: null,
  runError: null,
  runState: null,
  textStyle: null,
  thumbUrl: null,
};
const frame: BoardItem = {
  ...base,
  body: "Business card · Front",
  height: 300,
  id: "card",
  kind: "frame",
  width: 525,
  x: 0,
  y: 0,
  z: 0,
};
const other: BoardItem = { ...frame, id: "other", x: 1000 };
const box: BoardItem = {
  ...base,
  config: {
    fill: "#123456",
    opacity: 1,
    radius: 0,
    stroke: "#00000000",
    strokeWidth: 0,
    tool: "rect",
  },
  height: 80,
  id: "box",
  kind: "drawing",
  width: 80,
  x: 40,
  y: 40,
  z: 1,
};
const board = {
  id: "b1",
  items: [frame, box, other],
  updatedAt: "2026-12-25T00:00:00.000Z",
  wires: [],
} as unknown as Board;
const kit = { doc: EMPTY_KIT, id: "k", resolvedDoc: EMPTY_KIT } as never;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
});
beforeAll(async () => {
  await page.viewport(1440, 900);
});

describe("cardSidesOf", () => {
  it("switches between a front and the back paired with it", () => {
    const back = { ...frame, id: "back", x: 2000 };
    expect(
      cardSidesOf([frame, other, back], "card", ["card", "back"]).map(
        (f) => f.id
      )
    ).toEqual(["card", "back"]);
    expect(cardSidesOf([frame, other, back], "card")).toEqual([]);
  });
});

describe("frameToOpen", () => {
  it("opens the frame asked for, else the board's first frame", () => {
    expect(frameToOpen([frame, other], "other")).toBe("other");
    expect(frameToOpen([frame, other], "gone")).toBe("card");
    expect(frameToOpen([box], null)).toBeNull();
  });

  it("with no frame named, opens the frame the tile shows, not the first stored", () => {
    // Stored first but lower on the board, and empty: the tile shows `card`.
    const later: BoardItem = { ...frame, id: "later", y: 900 };
    expect(frameToOpen([later, frame, box], null)).toBe("card");
  });

  it("never stands in another kind of design for a deleted frame", () => {
    // A letterhead whose frame was deleted, on a board of social posts.
    const cover = {
      ...frame,
      height: 1005,
      id: "facebook-cover",
      width: 1920,
    } as BoardItem;
    const letter = {
      ...frame,
      height: 3300,
      id: "letter",
      width: 2550,
      y: 2000,
    } as BoardItem;
    expect(frameToOpen([cover, letter], "deleted", "letterhead")).toBe(
      "letter"
    );
    expect(frameToOpen([cover], "deleted", "letterhead")).toBeNull();
    expect(frameToOpen([cover], "deleted", "card")).toBeNull();
    const card = { ...cover, height: 651, id: "uk-card", width: 1004 };
    expect(frameToOpen([cover, card], "deleted", "card")).toBe("uk-card");
  });
});

describe("FrameDesignScreen", () => {
  it("opens the frame editor on the deliverable and saves a change back", async () => {
    vi.spyOn(boardsApi, "get").mockResolvedValue(board);
    const update = vi
      .spyOn(boardsApi, "update")
      .mockResolvedValue({ ...board, updatedAt: "2026-12-25T00:00:01.000Z" });
    const onClose = vi.fn();
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root?.render(
        <FrameDesignScreen
          boardId="b1"
          frameId="card"
          kit={kit}
          onClose={onClose}
        />
      )
    );
    await vi.waitFor(() =>
      expect(document.querySelector('[data-layer-id="box"]')).not.toBeNull()
    );
    // The other frame on the board is not what is being edited.
    expect(document.querySelector('[data-layer-id="other"]')).toBeNull();

    const row = document.querySelector(".creative__layer-row");
    act(() => (row as HTMLButtonElement).click());
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Delete" })
      );
    });
    await vi.waitFor(() => expect(update).toHaveBeenCalled(), {
      timeout: 3000,
    });
    const [id, sent] = update.mock.calls[0] ?? [];
    expect(id).toBe("b1");
    expect(sent?.baseUpdatedAt).toBe("2026-12-25T00:00:00.000Z");
    // The whole board goes back, the other frame kept, the box gone.
    expect(sent?.items?.map((i) => i.id).sort()).toEqual(["card", "other"]);
  });

  it("switches a business card between its front and back", async () => {
    const front: BoardItem = { ...frame, config: { cardSide: "front" } };
    const back: BoardItem = {
      ...frame,
      config: { cardSide: "back" },
      id: "back",
      x: 1000,
    };
    const backBox: BoardItem = { ...box, id: "back-box", x: 1040 };
    vi.spyOn(boardsApi, "get").mockResolvedValue({
      ...board,
      items: [front, box, back, backBox],
    } as Board);
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root?.render(
        <FrameDesignScreen
          boardId="b1"
          frameId="card"
          kit={kit}
          onClose={vi.fn()}
        />
      )
    );
    await vi.waitFor(() =>
      expect(document.querySelector('[data-layer-id="box"]')).not.toBeNull()
    );
    const backButton = [
      ...document.querySelectorAll('[aria-label="Card side"] button'),
    ].find((b) => b.textContent === "Back") as HTMLButtonElement;
    expect(backButton.getAttribute("aria-pressed")).toBe("false");
    act(() => backButton.click());
    await vi.waitFor(() =>
      expect(
        document.querySelector('[data-layer-id="back-box"]')
      ).not.toBeNull()
    );
    expect(document.querySelector('[data-layer-id="box"]')).toBeNull();
  });

  it("shows no side switch on a design with one side", async () => {
    vi.spyOn(boardsApi, "get").mockResolvedValue(board);
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root?.render(
        <FrameDesignScreen
          boardId="b1"
          frameId="card"
          kit={kit}
          onClose={vi.fn()}
        />
      )
    );
    await vi.waitFor(() =>
      expect(document.querySelector('[data-layer-id="box"]')).not.toBeNull()
    );
    expect(document.querySelector('[aria-label="Card side"]')).toBeNull();
  });

  it("opens the SVG editor on a drawing and writes the edit back to the board", async () => {
    const mark: BoardItem = {
      ...base,
      height: 60,
      id: "mark",
      imageUrl: "https://example.com/mark.svg",
      kind: "reference",
      width: 60,
      x: 100,
      y: 100,
      z: 2,
    };
    vi.spyOn(boardsApi, "get").mockResolvedValue({
      ...board,
      items: [frame, mark],
    } as Board);
    const update = vi
      .spyOn(boardsApi, "update")
      .mockResolvedValue({ ...board, updatedAt: "2026-12-25T00:00:01.000Z" });
    vi.spyOn(portfolioService, "uploadImageFile").mockResolvedValue({
      url: "https://example.com/mark-edited.svg",
    } as never);
    // The board save keeps a layer's source, so the new picture goes
    // through the SVG write-back, as it does on the canvas.
    const writeback = vi
      .spyOn(boardsApi, "writebackSvgAt")
      .mockResolvedValue({ imageUrl: "https://example.com/mark-edited.svg" });
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root?.render(
        <FrameDesignScreen
          boardId="b1"
          frameId="card"
          kit={kit}
          onClose={vi.fn()}
        />
      )
    );
    await vi.waitFor(() =>
      expect(document.querySelector("[data-frame-editor]")).not.toBeNull()
    );
    // The editor opens here: before, nothing on this screen answered.
    act(() =>
      openSvgEditor({ itemId: "mark", url: "https://example.com/mark.svg" })
    );
    await vi.waitFor(() =>
      expect(document.querySelector(".svg-editor")).not.toBeNull()
    );
    // Its save is written back to the board, then lands on the layer.
    await act(() =>
      saveSvgEdit("mark", "<svg xmlns='http://www.w3.org/2000/svg'/>")
    );
    expect(writeback).toHaveBeenCalledWith(
      board.id,
      "mark",
      "https://example.com/mark-edited.svg"
    );
    await vi.waitFor(() => expect(update).toHaveBeenCalled(), {
      timeout: 3000,
    });
    const sent = update.mock.calls.at(-1)?.[1];
    expect(sent?.items?.find((i) => i.id === "mark")?.imageUrl).toBe(
      "https://example.com/mark-edited.svg"
    );
  });
});
