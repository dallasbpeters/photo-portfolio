import { expect, it } from "vitest";
import type { BrandComponent } from "../../boards/components/model";
import type { BoardItem } from "../../types";
import { visitorFields } from "./visitorFields";

const base = {
  body: null,
  config: null,
  creditName: null,
  creditUrl: null,
  fontSize: null,
  imageUrl: null,
  nodeType: null,
  photoId: null,
  result: null,
  runError: null,
  runState: null,
  textStyle: null,
  thumbUrl: null,
} as const;

const component: BrandComponent = {
  height: 40,
  id: "c1",
  kitId: "k",
  layers: [
    {
      body: "Title",
      config: null,
      fontSize: 20,
      height: 20,
      imageUrl: null,
      kind: "text",
      lid: "t",
      thumbUrl: null,
      width: 100,
      x: 0,
      y: 0,
    },
  ],
  name: "FigureCaption",
  placement: {},
  props: [
    { field: "body", id: "title", lid: "t", name: "Title", type: "text" },
    {
      field: "color",
      id: "ink",
      lid: "t",
      name: "Ink",
      overridable: true,
      type: "color",
    },
    {
      field: "body",
      id: "locked",
      lid: "t",
      name: "Locked",
      overridable: false,
      type: "text",
    },
  ],
  updatedAt: "",
  width: 100,
};

const frame = (id: string, body: string, x: number): BoardItem => ({
  ...base,
  body,
  height: 400,
  id,
  kind: "frame",
  width: 400,
  x,
  y: 0,
  z: 0,
});

const copy = (id: string, x: number, title?: string): BoardItem => ({
  ...base,
  config: { component: "c1", props: title ? { title } : {} },
  height: 40,
  id,
  kind: "component",
  width: 100,
  x,
  y: 50,
  z: 1,
});

it("lists each frame's exposed text, with its current words", () => {
  const groups = visitorFields(
    [
      frame("f1", "Page 1", 0),
      frame("f2", "Page 2", 1000),
      copy("a", 10, "Review the request"),
      copy("b", 1010),
      copy("loose", 3000),
    ],
    [component]
  );
  expect(groups.map((g) => g.name)).toEqual([
    "Page 1",
    "Page 2",
    "On the board",
  ]);
  expect(groups[0]?.fields).toEqual([
    {
      component: "FigureCaption",
      itemId: "a",
      label: "Title",
      propId: "title",
      value: "Review the request",
    },
  ]);
  // A copy that sets nothing shows the component's own words.
  expect(groups[1]?.fields[0]?.value).toBe("Title");
});
