import { describe, expect, it } from "vitest";
import {
  frameLocks,
  liftToFrames,
} from "../../../../src/boards/geometry/frameLock";
import type { BoardItem } from "../../../../src/types";

const frame = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number
): BoardItem =>
  ({
    body: id,
    config: { designed: true },
    height: h,
    id,
    kind: "frame",
    width: w,
    x,
    y,
    z: 0,
  }) as unknown as BoardItem;

/** Lifts until it settles, as the canvas's effect does; throws on a loop. */
const settle = (start: Set<string>, items: BoardItem[]) => {
  const locks = frameLocks(items);
  let current: ReadonlySet<string> = start;
  for (let i = 0; i < 20; i += 1) {
    const next = liftToFrames(current, locks);
    if (next === current) {
      return [...current];
    }
    current = next;
  }
  throw new Error("The selection never settles");
};

describe("a design frame dragged onto another", () => {
  it("settles when each frame's centre is inside the other", () => {
    // A big frame dragged over a smaller one: each centre in the other.
    const big = frame("big", 0, 0, 400, 300);
    const small = frame("small", 150, 100, 200, 150);
    expect(settle(new Set(["big"]), [big, small])).toEqual(["big"]);
    expect(settle(new Set(["small"]), [big, small])).toEqual(["big"]);
  });

  it("settles for two frames the same size on the same spot", () => {
    const a = frame("a", 0, 0, 300, 300);
    const b = frame("b", 0, 0, 300, 300);
    expect(() => settle(new Set(["a"]), [a, b])).not.toThrow();
  });

  it("still makes a smaller frame dropped in a bigger one part of it", () => {
    const outer = frame("outer", 0, 0, 1000, 800);
    const inner = frame("inner", 100, 100, 200, 150);
    expect(frameLocks([outer, inner]).get("inner")?.owner).toBe("outer");
    expect(frameLocks([outer, inner]).has("outer")).toBe(false);
  });
});
