import { describe, expect, it } from "vitest";
import { cleanProps } from "../../../../config/canvasComponentProps";
import { FIELDS_OF } from "../../../../src/boards/components/fields";
import {
  type BrandComponent,
  resolvedLayers,
} from "../../../../src/boards/components/model";
import { startingProps } from "../../../../src/boards/components/startingProps";

const LOGO = "https://example.com/mark.svg";

const component: BrandComponent = {
  height: 100,
  id: "c1",
  kitId: "k1",
  layers: [
    {
      body: null,
      config: null,
      fontSize: null,
      height: 80,
      imageUrl: "https://example.com/photo.jpg",
      kind: "reference",
      lid: "pic",
      thumbUrl: "https://example.com/photo.jpg",
      width: 80,
      x: 0,
      y: 0,
    },
  ],
  name: "Card",
  placement: {},
  props: [],
  updatedAt: "",
  width: 100,
};

describe("a component's picture as a property", () => {
  it("is offered on every picture layer", () => {
    expect(FIELDS_OF.reference.map((f) => f.field)).toContain("image");
    expect(FIELDS_OF.photo.map((f) => f.field)).toContain("image");
  });

  it("is a property from the start", () => {
    const props = startingProps(component);
    expect(props).toEqual([
      expect.objectContaining({ field: "image", lid: "pic", type: "image" }),
    ]);
  });

  it("swaps the picture on a copy, an SVG included", () => {
    const props = startingProps(component);
    const [layer] = resolvedLayers(
      { ...component, props },
      { [props[0]?.id ?? ""]: LOGO }
    );
    expect(layer?.imageUrl).toBe(LOGO);
    expect(layer?.thumbUrl).toBe(LOGO);
  });

  it("survives being saved", () => {
    const saved = cleanProps(startingProps(component));
    expect(saved[0]?.type).toBe("image");
  });
});
