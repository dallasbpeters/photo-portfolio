import "../../../index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import {
  FrameDesignScreen,
  frameToOpen,
} from "../../../components/client/FrameDesignScreen";
import { EMPTY_KIT } from "../../../config/brandKit";
import { boardsApi } from "../../../services/portfolioService";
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

describe("frameToOpen", () => {
  it("opens the frame asked for, else the board's first frame", () => {
    expect(frameToOpen([frame, other], "other")).toBe("other");
    expect(frameToOpen([frame, other], "gone")).toBe("card");
    expect(frameToOpen([box], null)).toBeNull();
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
});
