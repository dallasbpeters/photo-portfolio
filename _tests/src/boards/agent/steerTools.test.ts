import { expect, it } from "vitest";
import { STEER_TOOLS } from "../../../../src/boards/agent/steerTools";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

const v = (n: number) => ({
  description: null,
  height: 10,
  isVector: false,
  url: `https://x.test/${n}.png`,
  width: 10,
});

const node = {
  ...BLANK_ITEM,
  config: { model: "auto" },
  height: 100,
  id: "gen",
  kind: "op",
  nodeType: "generate",
  result: { history: [v(1), v(2), v(3)], url: v(3).url },
  width: 100,
  x: 0,
  y: 0,
  z: 1,
} as unknown as BoardItem;

it("marks versions for the agent, and lists them back with their marks", () => {
  let items = [node];
  const ctx = {
    change: (next: BoardItem[]) => {
      items = next;
      return next;
    },
  };
  const run = (name: string, input: Record<string, unknown>) =>
    STEER_TOOLS[name]?.(ctx, input, { items, wires: [] });
  expect(
    run("mark_versions", {
      itemId: "gen",
      like: [3],
      note: "too flat",
      reject: [1, 2],
    })
  ).toEqual({ itemId: "gen", liked: 1, rejected: 2, steering: true });
  const listed = run("list_versions", { itemId: "gen" }) as {
    versions: { mark: string | null; note: string | null; version: number }[];
  };
  expect(listed.versions.map((x) => [x.version, x.mark, x.note])).toEqual([
    [1, "rejected", "too flat"],
    [2, "rejected", "too flat"],
    [3, "liked", "too flat"],
  ]);
  run("mark_versions", { itemId: "gen", steering: false });
  expect(run("list_versions", { itemId: "gen" })).toMatchObject({
    steering: false,
    switchedOff: true,
  });
  expect(() => run("mark_versions", { itemId: "gen", reject: [9] })).toThrow(
    "no version 9"
  );
});
