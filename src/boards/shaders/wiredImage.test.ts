import { expect, it } from "vitest";
import { insertImage, type ShaderLayer } from "./shaderConfig";

const names = (layers: ShaderLayer[]): unknown[] =>
  layers.map((l) => (l.children ? { [l.name]: names(l.children) } : l.name));

it("puts a wired picture under a cursor flow, not over it", () => {
  const stack: ShaderLayer[] = [
    {
      children: [
        { id: "s", name: "Swirl", props: {} },
        { id: "c", name: "ChromaFlow", props: {} },
      ],
      id: "g",
      name: "Glass",
      props: {},
    },
  ];
  expect(names(insertImage(stack, "https://x/p.png"))).toEqual([
    { Glass: ["Swirl", "ImageTexture", "ChromaFlow"] },
  ]);
});

it("still puts it last, inside the last effect, with no cursor layer", () => {
  const stack: ShaderLayer[] = [
    {
      children: [{ id: "p", name: "Plasma", props: {} }],
      id: "d",
      name: "Dither",
      props: {},
    },
  ];
  expect(names(insertImage(stack, "https://x/p.png"))).toEqual([
    { Dither: ["Plasma", "ImageTexture"] },
  ]);
  expect(
    names(insertImage([{ id: "c", name: "ChromaFlow", props: {} }], "u"))
  ).toEqual(["ImageTexture", "ChromaFlow"]);
});
