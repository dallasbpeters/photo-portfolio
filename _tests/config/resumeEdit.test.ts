import { expect, it } from "vitest";
import {
  duplicateNode,
  insertChild,
  moveNode,
  nodeAt,
  patchNode,
  removeNode,
  unusedRules,
  walkLayout,
} from "../../config/resumeEdit";
import type { ResumeLayout } from "../../config/resumeLayout";
import { PAGE_RULE } from "../../config/resumeTheme";

const layout: ResumeLayout = {
  children: [
    {
      children: [
        {
          content: { kind: "static", value: "A" },
          id: "a",
          style: "big",
          type: "text",
        },
        { content: { kind: "static", value: "B" }, id: "b", type: "text" },
      ],
      id: "box",
      style: "box",
      type: "view",
    },
    { id: "line", type: "rule" },
  ],
  version: 1,
};

const ids = (l: ResumeLayout, parent: string[] = []) =>
  (parent.length ? nodeAt(l, parent)?.children : l.children)?.map((n) => n.id);

it("finds a node by its path, and nothing for a wrong one", () => {
  expect(nodeAt(layout, ["box", "b"])?.id).toBe("b");
  expect(nodeAt(layout, ["box", "nobody"])).toBeNull();
});

it("adds a child with an id no sibling has, and says where it is", () => {
  const first = insertChild(layout, ["box"], "text");
  const second = insertChild(first.layout, ["box"], "text");
  expect(nodeAt(second.layout, first.path)?.type).toBe("text");
  expect(second.path).not.toEqual(first.path);
  expect(new Set(ids(second.layout, ["box"])).size).toBe(4);
  expect(ids(layout, ["box"])).toEqual(["a", "b"]);
});

it("moves a node among its siblings and stops at the ends", () => {
  expect(ids(moveNode(layout, ["box", "a"], 1), ["box"])).toEqual(["b", "a"]);
  expect(ids(moveNode(layout, ["box", "a"], -1), ["box"])).toEqual(["a", "b"]);
});

it("copies a node next to itself under a new id", () => {
  const made = duplicateNode(layout, ["box"]);
  expect(ids(made.layout)).toHaveLength(3);
  expect(made.path).not.toEqual(["box"]);
  expect(nodeAt(made.layout, made.path)?.children).toHaveLength(2);
});

it("removes and changes one node only", () => {
  expect(ids(removeNode(layout, ["box", "a"]), ["box"])).toEqual(["b"]);
  const patched = patchNode(layout, ["box", "b"], { style: "big" });
  expect(nodeAt(patched, ["box", "b"])?.style).toBe("big");
  expect(nodeAt(patched, ["box", "a"])).toBe(nodeAt(layout, ["box", "a"]));
});

it("walks every node, and lists the rules nothing names", () => {
  expect(walkLayout(layout).map((w) => w.node.id)).toEqual([
    "box",
    "a",
    "b",
    "line",
  ]);
  const theme = { big: {}, box: {}, old: {}, [PAGE_RULE]: {} };
  expect(unusedRules(layout, theme, PAGE_RULE)).toEqual(["old"]);
});
