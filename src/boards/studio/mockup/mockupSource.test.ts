import { expect, it } from "vitest";
import { BLANK_ITEM } from "../../../components/admin/boardEditor/placement";
import type { BoardItem } from "../../../types";
import { frameShows, renderFrameAsSeen } from "./mockupSource";

/** A flat picture of one color, as a data URL. */
const swatch = (color: string): string => {
  const canvas = document.createElement("canvas");
  canvas.width = 40;
  canvas.height = 40;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 40, 40);
  }
  return canvas.toDataURL("image/png");
};

const item = (patch: Partial<BoardItem> & Pick<BoardItem, "id" | "kind">) =>
  ({
    ...BLANK_ITEM,
    height: 100,
    width: 100,
    x: 0,
    y: 0,
    z: 1,
    ...patch,
  }) as BoardItem;

// A frame, 400 wide: a photo of its own on the left, a frame inside it on
// the right holding a photo, and a generate node's picture at the foot.
const RED = swatch("#ff0000");
const BLUE = swatch("#0000ff");
const GREEN = swatch("#00ff00");
const board: BoardItem[] = [
  item({ height: 400, id: "frame", kind: "frame", width: 400, z: 0 }),
  item({ id: "own", imageUrl: RED, kind: "photo", x: 10, y: 10, z: 1 }),
  item({
    height: 150,
    id: "inner",
    kind: "frame",
    width: 150,
    x: 220,
    y: 10,
    z: 2,
  }),
  item({ id: "nested", imageUrl: BLUE, kind: "photo", x: 240, y: 30, z: 3 }),
  item({
    id: "node",
    kind: "op",
    nodeType: "generate",
    result: { url: GREEN } as BoardItem["result"],
    x: 10,
    y: 250,
    z: 4,
  }),
];

it("draws what the board shows in a frame, not only its own layers", async () => {
  const { layers, release } = await frameShows(board[0], board);
  release();
  expect(layers.map((l) => l.id)).toEqual(["own", "nested", "node"]);
  expect(layers.find((l) => l.id === "node")?.imageUrl).toBe(GREEN);
});

it("puts every one of them in the picture", async () => {
  const png = await renderFrameAsSeen(board[0], board);
  const bitmap = await createImageBitmap(png);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  ctx?.drawImage(bitmap, 0, 0);
  const k = bitmap.width / 400;
  const at = (x: number, y: number) =>
    [...(ctx?.getImageData(x * k, y * k, 1, 1).data ?? [])].slice(0, 3);
  expect(at(60, 60)).toEqual([255, 0, 0]);
  expect(at(290, 80)).toEqual([0, 0, 255]);
  expect(at(60, 300)).toEqual([0, 255, 0]);
});
