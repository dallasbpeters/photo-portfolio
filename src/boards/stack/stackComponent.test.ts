import { describe, expect, it } from "vitest";
import { BLANK_ITEM } from "../../components/admin/boardEditor/placement";
import type { BoardItem } from "../../types";
import { draftFrom, stackChildrenAs } from "../components/model";
import { makeStack } from "./stackCommands";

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
