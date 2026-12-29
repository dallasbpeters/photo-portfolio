import { describe, expect, it } from "vitest";
import { detachInstance } from "../../../boards/components/detachInstance";
import {
  type BrandComponent,
  draftFrom,
  newInstance,
} from "../../../boards/components/model";
import type { BoardItem } from "../../../types";

const item = (over: Partial<BoardItem>): BoardItem =>
  ({
    body: null,
    config: null,
    fontSize: null,
    height: 100,
    id: "x",
    kind: "text",
    width: 100,
    x: 0,
    y: 0,
    z: 0,
    ...over,
  }) as BoardItem;

const made = item({
  height: 1000,
  id: "old-frame",
  kind: "frame",
  width: 1000,
});
// Layers as they sat in the frame the component was made in.
const text = item({
  body: "Hi",
  config: { frame: "old-frame" },
  fontSize: 20,
  id: "t",
  z: 2,
});
const box = item({
  config: { fill: "#000", frame: "old-frame", tool: "rect" },
  id: "b",
  kind: "drawing",
  z: 1,
});
const component: BrandComponent = {
  ...draftFrom([text, box], made, "Tag"),
  id: "c1",
  kitId: "k",
  updatedAt: "",
};

const here = item({ height: 500, id: "new-frame", kind: "frame", width: 500 });
const instance = {
  ...newInstance(component, { x: 10, y: 10 }, []),
  config: { component: "c1", frame: "new-frame", props: {} },
  id: "inst",
  z: 3,
};
const above = item({ id: "above", z: 4 });
const below = item({ id: "below", z: 1 });

let n = 0;
const ids = () => {
  n += 1;
  return `new-${n}`;
};

describe("detachInstance", () => {
  it("keeps the detached layers in the frame the instance was in", () => {
    const out = detachInstance(
      [here, below, instance, above],
      instance,
      component,
      ids
    );
    expect(out?.layers).toHaveLength(2);
    for (const layer of out?.layers ?? []) {
      expect((layer.config as { frame?: string }).frame).toBe("new-frame");
    }
    expect(out?.items.some((i) => i.id === "inst")).toBe(false);
  });

  it("stacks the layers on whole numbers and lifts what was above", () => {
    const out = detachInstance(
      [here, below, instance, above],
      instance,
      component,
      ids
    );
    expect(out?.layers.map((l) => l.z)).toEqual([3, 4]);
    expect(out?.items.find((i) => i.id === "above")?.z).toBe(5);
    expect(out?.items.find((i) => i.id === "below")?.z).toBe(1);
  });

  it("leaves a loose instance's layers in no frame", () => {
    const loose = { ...instance, config: { component: "c1", props: {} } };
    const out = detachInstance([loose], loose, component, ids);
    for (const layer of out?.layers ?? []) {
      expect(
        (layer.config as { frame?: string } | null)?.frame
      ).toBeUndefined();
    }
  });
});
