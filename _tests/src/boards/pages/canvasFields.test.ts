import { expect, it } from "vitest";
import type { TextStyle } from "../../../../config/textStyle.js";
import type { BrandComponent } from "../../../../src/boards/components/model";
import {
  canvasFields,
  withCanvasValue,
} from "../../../../src/boards/pages/canvasComponentFields";

const layer = (lid: string, body: string) => ({
  body,
  config: null,
  fontSize: 16,
  height: 20,
  imageUrl: null,
  kind: "text" as const,
  lid,
  textStyle: { color: "#111111" } as TextStyle,
  thumbUrl: null,
  width: 100,
  x: 0,
  y: 0,
});
const card: BrandComponent = {
  height: 40,
  id: "card",
  kitId: "kit",
  layers: [layer("a", "Title"), layer("b", "Note")],
  name: "Card",
  placement: {},
  props: [],
  updatedAt: "",
  width: 100,
};

it("lists every layer's fields when the component exposes none", () => {
  expect(canvasFields(card).map((f) => f.label)).toEqual([
    "Text 1 · Text",
    "Text 1 · Text color",
    "Text 2 · Text",
    "Text 2 · Text color",
  ]);
});

it("lists exposed properties, and sets every layer one targets", () => {
  const exposed: BrandComponent = {
    ...card,
    props: [
      {
        field: "color",
        id: "ink",
        lid: "a",
        more: [{ field: "color", lid: "b" }],
        name: "Ink",
        type: "color",
      },
    ],
  };
  const [ink] = canvasFields(exposed);
  expect(ink.label).toBe("Ink");
  const next = withCanvasValue(exposed, ink.targets, "#ff0000");
  expect(next.layers.map((l) => l.textStyle?.color)).toEqual([
    "#ff0000",
    "#ff0000",
  ]);
});
