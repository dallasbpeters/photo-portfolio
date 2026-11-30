import { describe, expect, it } from "vitest";
import { stackOf } from "../../../../config/stackLayout";
import {
  DESIGN_TOOLS,
  type DesignToolContext,
} from "../../../../src/boards/agent/designTools";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

const item = (over: Partial<BoardItem>): BoardItem => ({
  ...BLANK_ITEM,
  height: 100,
  id: "x",
  kind: "photo",
  width: 100,
  x: 0,
  y: 0,
  z: 1,
  ...over,
});

const photo = item({
  height: 300,
  id: "a",
  imageUrl: "https://example.com/a.jpg",
  photoId: "p1",
  width: 400,
});

const boardOf = (
  items: BoardItem[],
  extra: Partial<DesignToolContext> = {}
) => {
  const graph = { items, wires: [] };
  const ctx: DesignToolContext = {
    change: (next) => {
      graph.items = next;
    },
    read: () => graph,
    ...extra,
  };
  const run = async (name: string, input: Record<string, unknown>) =>
    (await DESIGN_TOOLS[name]?.(ctx, input, graph)) as Record<string, unknown>;
  return { graph, run };
};

const overlaps = (a: BoardItem, b: BoardItem) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

describe("the agent's design tools", () => {
  it("looks at a picture on the board by its address", async () => {
    const { run } = boardOf([photo]);
    const out = await run("analyze_image", {
      itemId: "a",
      question: "colors",
    });
    expect(out.picture).toBe("https://example.com/a.jpg");
    expect(out.question).toBe("colors");
  });

  it("draws a frame as one picture to look at it", async () => {
    const frame = item({ id: "f", kind: "frame" });
    const { run } = boardOf([frame], {
      frameImage: () =>
        Promise.resolve({
          height: 1350,
          url: "https://blob.example.com/f.png",
          width: 1080,
        }),
    });
    const out = await run("analyze_image", { itemId: "f" });
    expect(out.picture).toBe("https://blob.example.com/f.png");
    expect(out.size).toEqual({ height: 1350, width: 1080 });
  });

  it("refuses an item with no picture", async () => {
    const { run } = boardOf([item({ body: "hi", id: "t", kind: "text" })]);
    await expect(run("analyze_image", { itemId: "t" })).rejects.toThrow(
      "no picture"
    );
  });

  it("builds a frame with a column, and a row of two pictures inside it", async () => {
    const { graph, run } = boardOf([photo]);
    const out = await run("make_autolayout_frame", {
      children: [
        { fontSize: 64, text: "Autumn", type: "text", weight: 700 },
        {
          children: [
            { height: 300, sourceItemId: "a", type: "image", width: 300 },
            {
              height: 300,
              type: "image",
              url: "https://example.com/b.jpg",
              width: 300,
            },
          ],
          direction: "horizontal",
          gap: 20,
          type: "stack",
        },
        { fontSize: 24, text: "Six photographs", type: "text" },
      ],
      fill: "#ffffff",
      gap: 40,
      padding: 60,
      title: "Cover",
      width: 1080,
      x: 1000,
      y: 0,
    });
    const frame = graph.items.find((i) => i.kind === "frame");
    const root = graph.items.find((i) => i.id === out.stackId);
    expect(frame?.body).toBe("Cover");
    expect(frame?.width).toBe(1080);
    expect(root && stackOf(root)?.children).toHaveLength(3);
    // The frame grows to fit what it holds.
    expect(frame?.height).toBe(root?.height);

    const made = graph.items.filter((i) => i.id !== "a" && i.kind !== "frame");
    const [title, row, caption] = (
      stackOf(root as BoardItem)?.children ?? []
    ).map((id) => made.find((i) => i.id === id) as BoardItem);
    // Down the column in order, each below the last, inside the padding.
    expect(title?.y).toBe(60);
    expect((row?.y ?? 0) >= (title?.y ?? 0) + (title?.height ?? 0)).toBe(true);
    expect((caption?.y ?? 0) >= (row?.y ?? 0) + (row?.height ?? 0)).toBe(true);
    // The row fills the column across, and its pictures sit side by side.
    expect(row?.width).toBe(1080 - 120);
    const pics = made.filter((i) => i.imageUrl);
    expect(pics).toHaveLength(2);
    expect(overlaps(pics[0] as BoardItem, pics[1] as BoardItem)).toBe(false);
    expect(pics[0]?.y).toBe(pics[1]?.y);
  });

  it("puts items already on the board into a box, in the order given, and changes it later", async () => {
    const a = item({ body: "One", id: "t1", kind: "text", x: 0, y: 0 });
    const b = item({ body: "Two", id: "t2", kind: "text", x: 0, y: 500 });
    const { graph, run } = boardOf([a, b]);
    const out = await run("set_autolayout", { gap: 10, itemIds: ["t2", "t1"] });
    const box = graph.items.find((i) => i.id === out.stackId) as BoardItem;
    expect(stackOf(box)?.children).toEqual(["t2", "t1"]);
    const [two, one] = ["t2", "t1"].map(
      (id) => graph.items.find((i) => i.id === id) as BoardItem
    );
    expect(one.y).toBe(two.y + two.height + 10);

    await run("set_autolayout", {
      direction: "horizontal",
      gap: 30,
      stackId: out.stackId,
    });
    const after = graph.items.find((i) => i.id === out.stackId) as BoardItem;
    expect(stackOf(after)?.direction).toBe("horizontal");
    expect(stackOf(after)?.gap).toBe(30);
  });

  it("refuses a bad color and a frame in a box", async () => {
    const { run } = boardOf([item({ id: "f", kind: "frame" }), photo]);
    await expect(
      run("make_autolayout_frame", {
        children: [{ text: "x", type: "text" }],
        fill: "blue",
        width: 400,
      })
    ).rejects.toThrow("hex");
    await expect(run("set_autolayout", { itemIds: ["f"] })).rejects.toThrow(
      "frame"
    );
  });
});
