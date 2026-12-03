import { expect, it } from "vitest";
import { BLANK_ITEM } from "../../../../../src/components/admin/boardEditor/placement";
import {
  type Arrangement,
  recoverPageEdits,
} from "../../../../../src/components/admin/boardEditor/recoverPageEdits";
import type { BoardItem } from "../../../../../src/types";

const board = (opacity: number, x: number): Arrangement => ({
  items: [
    {
      ...BLANK_ITEM,
      config: {
        pageDesign: {
          concept: {
            elements: [
              { id: "menu", opacity },
              { id: "logo", x },
            ],
          },
        },
      },
      height: 900,
      id: "frame",
      kind: "frame",
      width: 1440,
      x: 0,
      y: 0,
      z: 1,
    } satisfies BoardItem,
  ],
  sources: [],
  wires: [],
});

it("keeps an open-state edit and a simultaneous edit to the logo", () => {
  const merged = recoverPageEdits(board(0, 0), board(1, 0), board(0, 80));
  expect(merged).toEqual(board(1, 80));
});
it("holds a draft when the same property changed in both windows", () => {
  expect(recoverPageEdits(board(0, 0), board(1, 0), board(0.5, 0))).toBeNull();
});
