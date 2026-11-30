import { describe, expect, it } from "vitest";
import {
  draftFrom,
  stackChildrenAs,
} from "../../../../src/boards/components/model";
import { makeStack } from "../../../../src/boards/stack/stackCommands";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

const UUID = "11111111-1111-4111-8111-111111111111";
/** A layer open for editing in component c1, through instance UUID. */
const open = (id: string, lid: string, y: number): BoardItem =>
  ({
    ...BLANK_ITEM,
    body: id,
    config: { component: { base: {}, c: "c1", i: UUID, l: lid } },
    height: 20,
    id,
    kind: "text",
    width: 100,
    x: 0,
    y,
    z: 1,
  }) as BoardItem;

describe("auto layout inside a component", () => {
  it("joins the component being edited, and is saved by layer id", () => {
    const made = makeStack(
      [open("a", "la", 0), open("b", "lb", 40)],
      ["a", "b"]
    );
    const stack = made?.items.find((i) => i.id === made.id);
    const link = (
      stack?.config as { component?: { c?: string; i?: string } } | undefined
    )?.component;
    expect(link?.c).toBe("c1");
    expect(link?.i).toBe(UUID);

    const lidOf = (item: BoardItem) =>
      (item.config as { component?: { l?: string } } | null)?.component?.l ??
      null;
    const draft = draftFrom(
      made?.items ?? [],
      { height: 500, width: 500, x: 0, y: 0 },
      "Card",
      [],
      lidOf
    );
    const saved = draft.layers.find(
      (l) => (l.config as { stack?: unknown } | null)?.stack
    );
    expect(
      (saved?.config as { stack: { children: string[] } } | undefined)?.stack
        .children
    ).toEqual(["la", "lb"]);
  });

  it("maps layer ids back to board ids when opened", () => {
    const config = { stack: { children: ["la", "lb", "gone"] } };
    const ids = new Map([
      ["la", "x1"],
      ["lb", "x2"],
    ]);
    const back = stackChildrenAs(config, (id) => ids.get(id));
    expect((back.stack as { children: string[] }).children).toEqual([
      "x1",
      "x2",
    ]);
  });
});

describe("a copy of a component with an auto layout", () => {
  const component = {
    height: 120,
    id: "c1",
    kitId: "k",
    layers: [
      {
        body: null,
        config: {
          fill: null,
          stack: {
            align: "start",
            children: ["t1", "t2"],
            direction: "vertical",
            gap: 10,
            padding: { bottom: 10, left: 10, right: 10, top: 10 },
            shadow: null,
          },
          stroke: "#000",
          strokeWidth: 0,
          tool: "rect",
        },
        fontSize: null,
        height: 120,
        imageUrl: null,
        kind: "drawing" as const,
        lid: "s",
        thumbUrl: null,
        width: 220,
        x: 0,
        y: 0,
      },
      ...["t1", "t2"].map((lid, i) => ({
        body: lid,
        config: null,
        fontSize: 20,
        height: 40,
        imageUrl: null,
        kind: "text" as const,
        lid,
        thumbUrl: null,
        width: 200,
        x: 10,
        y: 10 + i * 50,
      })),
    ],
    name: "Card",
    placement: {},
    props: [],
    updatedAt: "",
    width: 220,
  };
  const copy = {
    ...BLANK_ITEM,
    config: { component: "c1", props: {} },
    height: 240,
    id: "copy",
    kind: "component",
    width: 440,
    x: 0,
    y: 0,
    z: 1,
  } as BoardItem;

  it("is laid out wider, not scaled: the type keeps its size", async () => {
    const { expandInstance } = await import(
      "../../../../src/boards/components/model"
    );
    const drawn = expandInstance(copy, component);
    const text = drawn.find((l) => l.id === "copy~t1");
    expect(text?.fontSize).toBe(20);
    expect(text?.width).toBe(420);
    expect(drawn.find((l) => l.id === "copy~s")?.width).toBe(440);
  });

  it("takes back the layers in its box when the list was lost", async () => {
    const { expandInstance } = await import(
      "../../../../src/boards/components/model"
    );
    const lost = {
      ...component,
      layers: component.layers.map((l) =>
        l.lid === "s"
          ? {
              ...l,
              config: {
                ...l.config,
                stack: { ...(l.config?.stack as object), children: [] },
              },
            }
          : l
      ),
    };
    const drawn = expandInstance(copy, lost);
    expect(drawn.find((l) => l.id === "copy~t2")?.width).toBe(420);
  });
});

describe("item sizing inside a component", () => {
  it("follows its item from board id to layer id", () => {
    const config = {
      stack: {
        children: ["x1"],
        items: { gone: { w: "fill" }, x1: { w: "hug" } },
      },
    };
    const lids = new Map([["x1", "la"]]);
    const saved = stackChildrenAs(config, (id) => lids.get(id));
    expect((saved.stack as { items: unknown }).items).toEqual({
      la: { w: "hug" },
    });
  });
});
