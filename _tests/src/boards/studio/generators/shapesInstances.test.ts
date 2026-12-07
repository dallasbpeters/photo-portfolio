import { expect, it } from "vitest";
import { shapesOf } from "../../../../../src/boards/studio/generators/shapes";
import {
  instancesOf,
  instanceView,
  instanceWrite,
  interact,
} from "../../../../../src/boards/studio/generators/shapesInstances";

const ctx = {
  height: 600,
  palette: ["#111111", "#ff0000", "#0000ff"],
  width: 600,
} as never;

it("adds an instance beside the first, and edits one instance at a time", () => {
  let v = instanceWrite({ count: 20, shape: "circle" }, "instanceCount", 2);
  expect(instancesOf(v)).toHaveLength(2);
  // The new one is moved over, not on top of the first.
  expect(instancesOf(v)[1]?.cx).not.toBe(instancesOf(v)[0]?.cx ?? 50);
  v = instanceWrite(v, "instance", "2");
  v = instanceWrite(v, "shape", "star");
  expect(instanceView(v).shape).toBe("star");
  // The first keeps its own.
  expect(instancesOf(v)[0]?.shape).toBe("circle");
  // Shared settings stay the picture's.
  v = instanceWrite(v, "interaction", "room");
  expect(instancesOf(v)[0]?.interaction).toBe("room");
  // Fewer instances keeps the ones left as they were.
  v = instanceWrite(v, "instanceCount", 1);
  expect(instancesOf(v)).toHaveLength(1);
  expect(instanceView(v).shape).toBe("circle");
});

it("pushes copies of different instances apart, pulls them in, or shrinks them", () => {
  const a = [{ size: 10, x: 0, y: 0 }];
  const b = [{ size: 10, x: 15, y: 0 }];
  const gap = (g: { x: number }[][]) =>
    Math.abs((g[1]?.[0]?.x ?? 0) - (g[0]?.[0]?.x ?? 0));
  expect(gap(interact([a, b], "none", 100))).toBe(15);
  expect(gap(interact([a, b], "repel", 100))).toBeGreaterThan(15);
  expect(gap(interact([a, b], "attract", 100))).toBeLessThanOrEqual(15);
  expect(interact([a, b], "room", 100)[0]?.[0]?.size).toBeLessThan(10);
  // Copies of the same instance leave each other alone.
  expect(interact([[...a, ...b]], "repel", 100)[0]).toEqual([...a, ...b]);
});

it("draws every instance, and the interaction moves them", () => {
  const one = shapesOf({ count: 30, path: "ring", shape: "circle" }, ctx);
  const two = { count: 30, instanceCount: 2, path: "ring", shape: "circle" };
  const apart = shapesOf({ ...two, interaction: "repel" }, ctx);
  const still = shapesOf({ ...two, interaction: "none" }, ctx);
  expect(apart.length).toBe(one.length * 2);
  expect(JSON.stringify(apart)).not.toBe(JSON.stringify(still));
});

it("adds, duplicates, picks and removes instances from the tabs", () => {
  let v = instanceWrite(
    { count: 20, cx: 30, shape: "circle" },
    "instanceAction",
    "add"
  );
  expect(instancesOf(v)).toHaveLength(2);
  // Added and picked: the controls now show the new one.
  expect(instanceView(v).instance).toBe(2);
  v = instanceWrite(v, "shape", "star");
  v = instanceWrite(v, "instanceAction", "duplicate:2");
  expect(instancesOf(v).map((i) => i.shape)).toEqual([
    "circle",
    "star",
    "star",
  ]);
  expect(instanceView(v).instance).toBe(3);
  // A copy sits a little apart from the one it copies.
  expect(instancesOf(v)[2]?.cx).not.toBe(instancesOf(v)[1]?.cx);
  v = instanceWrite(v, "instanceAction", "select:1");
  expect(instanceView(v).shape).toBe("circle");
  // Removing the first moves the next into its place.
  v = instanceWrite(v, "instanceAction", "remove:1");
  expect(instancesOf(v).map((i) => i.shape)).toEqual(["star", "star"]);
  expect(instanceView(v).shape).toBe("star");
});
