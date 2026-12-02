import { expect, it } from "vitest";
import { renderFrameAt } from "../../../../src/boards/io/frameRender";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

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

const RED = swatch("#ff0000");
const BLUE = swatch("#0000ff");
const GREEN = swatch("#00ff00");

// A designed frame, 400 wide: a photo of its own, a frame inside it holding
// a photo, a frame inside that one holding another, and a node's picture.
const board: BoardItem[] = [
  item({
    config: { designed: true },
    height: 400,
    id: "frame",
    kind: "frame",
    width: 400,
    z: 0,
  }),
  item({ id: "own", imageUrl: RED, kind: "photo", x: 10, y: 10, z: 1 }),
  item({
    height: 180,
    id: "inner",
    kind: "frame",
    width: 180,
    x: 210,
    y: 10,
    z: 2,
  }),
  item({ id: "nested", imageUrl: BLUE, kind: "photo", x: 220, y: 20, z: 3 }),
  item({
    height: 160,
    id: "deeper",
    kind: "frame",
    width: 160,
    x: 210,
    y: 210,
    z: 4,
  }),
  item({
    id: "deepest",
    imageUrl: GREEN,
    kind: "photo",
    x: 230,
    y: 230,
    z: 5,
  }),
  item({
    id: "node",
    kind: "op",
    nodeType: "generate",
    result: { url: BLUE } as BoardItem["result"],
    x: 10,
    y: 250,
    z: 6,
  }),
];

it("downloads everything the frame shows, nested frames included", async () => {
  const png = await renderFrameAt(board[0] as BoardItem, board, 1);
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
  expect(at(270, 70)).toEqual([0, 0, 255]);
  expect(at(280, 280)).toEqual([0, 255, 0]);
  expect(at(60, 300)).toEqual([0, 0, 255]);
});
