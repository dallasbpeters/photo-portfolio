import { describe, expect, it } from "vitest";
import {
  filterLayerOf,
  followFilterLayers,
  layersOf,
  makeFilterLayer,
} from "../../../../src/boards/filters/filterLayers";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

const picture = {
  ...BLANK_ITEM,
  height: 200,
  id: "pic",
  imageUrl: "https://x.public.blob.vercel-storage.com/a.jpg",
  kind: "reference",
  width: 300,
  x: 100,
  y: 50,
  z: 3,
} as BoardItem;

const FILTER = { id: "wind-grain", values: {} };

const board = () => {
  const layer = makeFilterLayer(picture, FILTER, [picture]);
  return { items: [picture, layer], layer };
};

const find = (items: BoardItem[], id: string) =>
  items.find((i) => i.id === id) as BoardItem;

describe("filter layers", () => {
  it("is made over the whole picture, above it, showing its pixels", () => {
    const { layer } = board();
    expect([layer.x, layer.y, layer.width, layer.height]).toEqual([
      100, 50, 300, 200,
    ]);
    expect(layer.z).toBe(4);
    expect(layer.imageUrl).toBe(picture.imageUrl);
    expect(filterLayerOf(layer.config)).toEqual({
      box: { h: 200, w: 300, x: 0, y: 0 },
      of: "pic",
    });
  });

  it("follows its picture when the picture moves or is resized", () => {
    const { items, layer } = board();
    const moved = items.map((i) =>
      i.id === "pic" ? { ...i, height: 400, width: 600, x: 0, y: 0 } : i
    );
    const next = find(followFilterLayers(items, moved), layer.id);
    expect([next.x, next.y, next.width, next.height]).toEqual([0, 0, 600, 400]);
    expect(filterLayerOf(next.config)?.box).toEqual({
      h: 400,
      w: 600,
      x: 0,
      y: 0,
    });
  });

  it("brings the picture along when a layer over all of it is dragged", () => {
    const { items, layer } = board();
    const dragged = items.map((i) =>
      i.id === layer.id ? { ...i, x: 140, y: 90 } : i
    );
    const next = followFilterLayers(items, dragged);
    expect([find(next, "pic").x, find(next, "pic").y]).toEqual([140, 90]);
  });

  it("moves a smaller layer over its picture alone, showing that part", () => {
    const { items, layer } = board();
    const cut = followFilterLayers(
      items,
      items.map((i) => (i.id === layer.id ? { ...i, width: 100 } : i))
    );
    const moved = followFilterLayers(
      cut,
      cut.map((i) => (i.id === layer.id ? { ...i, x: 250 } : i))
    );
    expect(find(moved, "pic").x).toBe(100);
    expect(filterLayerOf(find(moved, layer.id).config)?.box).toEqual({
      h: 200,
      w: 300,
      x: -150,
      y: 0,
    });
  });

  it("goes with its picture, and when its filter is taken off", () => {
    const { items, layer } = board();
    expect(
      followFilterLayers(
        items,
        items.filter((i) => i.id !== "pic")
      ).map((i) => i.id)
    ).toEqual([]);
    const bare = items.map((i) =>
      i.id === layer.id
        ? { ...i, config: { filterLayer: i.config?.filterLayer } }
        : i
    );
    expect(followFilterLayers(items, bare).map((i) => i.id)).toEqual(["pic"]);
  });

  it("lists a picture's layers bottom first", () => {
    const { items, layer } = board();
    const second = makeFilterLayer(picture, FILTER, items);
    expect(second.z).toBe(layer.z + 1);
    expect(layersOf("pic", [second, ...items]).map((l) => l.id)).toEqual([
      layer.id,
      second.id,
    ]);
  });
});
