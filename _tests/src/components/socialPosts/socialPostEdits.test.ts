import { expect, it } from "vitest";
import {
  type GuidePost,
  withPost,
} from "../../../../config/guideSocialPosts.js";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import {
  frameWords,
  withoutPost,
  withWords,
} from "../../../../src/components/socialPosts/socialPostEdits";
import type { BoardItem } from "../../../../src/types";

const a: GuidePost = {
  boardId: "b",
  frameId: "f1",
  platform: "instagram-post",
};
const b: GuidePost = { boardId: "b", frameId: "f2", platform: "x-post" };

it("changes one post in its place, and merges into a duplicate", () => {
  expect(withPost([a, b], a, { ...a, caption: "  Hello  " })).toEqual([
    { ...a, caption: "Hello" },
    b,
  ]);
  const moved = { ...a, platform: "x-post" as const };
  expect(withPost([a, b], a, moved)).toEqual([moved, b]);
  // Made the same as another: one post, not two.
  expect(withPost([a, b], a, b)).toEqual([b]);
  expect(withoutPost([a, b], a)).toEqual([b]);
});

const item = (over: Partial<BoardItem>) =>
  ({ ...BLANK_ITEM, height: 20, width: 40, z: 1, ...over }) as BoardItem;

it("finds a frame's words in reading order, and changes only those edited", () => {
  const frame = item({
    height: 200,
    id: "f",
    kind: "frame",
    width: 200,
    x: 0,
    y: 0,
  });
  const items = [
    frame,
    item({ body: "Second", id: "t2", kind: "text", x: 10, y: 100 }),
    item({ body: "First", id: "t1", kind: "text", x: 10, y: 10 }),
    item({ id: "pic", kind: "reference", x: 50, y: 50 }),
    item({ body: "Outside", id: "t3", kind: "text", x: 900, y: 10 }),
  ];
  expect(frameWords(frame, items)).toEqual([
    { body: "First", id: "t1" },
    { body: "Second", id: "t2" },
  ]);
  const next = withWords(items, new Map([["t1", "New first"]]));
  expect(next.find((i) => i.id === "t1")?.body).toBe("New first");
  expect(next.find((i) => i.id === "t2")).toBe(items[1]);
  expect(next).toHaveLength(items.length);
});
