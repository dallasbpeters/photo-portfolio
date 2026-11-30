import { describe, expect, it } from "vitest";
import type { BrandComponent } from "../../../../src/boards/components/model";
import { visitorFields } from "../../../../src/pages/boardEdit/visitorFields";
import type { BoardItem } from "../../../../src/types";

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

it("lists each frame's exposed text and colors, with their current values", () => {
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
      type: "text",
      value: "Review the request",
    },
    {
      component: "FigureCaption",
      itemId: "a",
      label: "Ink",
      propId: "ink",
      type: "color",
      value: "",
    },
  ]);
  // A copy that sets nothing shows the component's own words.
  expect(groups[1]?.fields[0]?.value).toBe("Title");
});

it("lists a text layer switched to Visitors can edit, by its kept name", () => {
  const text: BoardItem = {
    ...base,
    body: "Start with the way you quote today",
    config: { visitorEdit: true, visitorLabel: "Headline" },
    height: 40,
    id: "t1",
    kind: "text",
    width: 300,
    x: 20,
    y: 20,
    z: 2,
  };
  const closed: BoardItem = { ...text, config: null, id: "t2" };
  const [group] = visitorFields([frame("f1", "Page 1", 0), text, closed], []);
  expect(group?.fields).toEqual([
    {
      component: "Text",
      itemId: "t1",
      label: "Headline",
      propId: "body",
      type: "text",
      value: "Start with the way you quote today",
    },
  ]);
});

describe("the colors a visitor picks from", () => {
  it("offers the board's named colors first, then the colors in use, each once", async () => {
    const { swatchesFor } = await import(
      "../../../../src/pages/boardEdit/VisitorEditPanel"
    );
    const out = swatchesFor(
      [{ name: "Navy", value: "#041045" }],
      [
        {
          fields: [
            {
              component: "Card",
              itemId: "a",
              label: "Ground",
              propId: "bg",
              type: "color",
              value: "#041045",
            },
            {
              component: "Card",
              itemId: "a",
              label: "Ink",
              propId: "ink",
              type: "color",
              value: "#FF6B4A",
            },
            {
              component: "Card",
              itemId: "a",
              label: "Title",
              propId: "t",
              type: "text",
              value: "#hashtag",
            },
          ],
          id: "f",
          name: "Frame",
        },
      ]
    );
    expect(out).toEqual([
      { color: "#041045", title: "Navy" },
      { color: "#FF6B4A", title: "Card · Ink" },
    ]);
  });
});
