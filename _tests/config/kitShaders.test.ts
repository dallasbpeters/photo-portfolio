import { describe, expect, it } from "vitest";
import { EMPTY_KIT, sanitizeKitDoc } from "../../config/brandKit";
import { resolveKitDoc } from "../../config/brandKitInherit";
import {
  cleanKitShader,
  isKitModel,
  MAX_KIT_SHADERS,
} from "../../config/kitShaders";

const glow = {
  id: "s1",
  layers: [
    {
      children: [{ id: "c1", name: "Plasma", props: { speed: 0.4 } }],
      id: "e1",
      name: "Bloom",
      props: { intensity: 1.2 },
    },
  ],
  name: "Brand glow",
};

describe("kit shaders", () => {
  it("keeps a stack's layers, nesting and props", () => {
    expect(cleanKitShader(glow)).toEqual(glow);
  });

  it("drops layers with a bad name and shaders with nothing left", () => {
    expect(
      cleanKitShader({
        ...glow,
        layers: [{ id: "x", name: "<script>", props: {} }],
      })
    ).toBeNull();
    expect(cleanKitShader({ ...glow, name: "" })).toBeNull();
  });

  it("survives a kit save, capped in number", () => {
    const doc = sanitizeKitDoc({
      shaders: Array.from({ length: MAX_KIT_SHADERS + 3 }, (_, i) => ({
        ...glow,
        id: `s${i}`,
      })),
    });
    expect(doc.shaders).toHaveLength(MAX_KIT_SHADERS);
    expect(doc.shaders[0]?.layers[0]?.children?.[0]?.name).toBe("Plasma");
  });

  it("a sub-brand with none uses its parent's", () => {
    const parent = { ...EMPTY_KIT, shaders: [glow] };
    expect(resolveKitDoc(EMPTY_KIT, parent).shaders[0]?.name).toBe(
      "Brand glow"
    );
  });
});

describe("a 3D piece from the 3D SVG Studio", () => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h10v10z"/></svg>';

  it("is kept with its SVG and settings, and the shader behind it", () => {
    const piece = cleanKitShader({
      id: "m1",
      layers: [{ id: "x", name: "Plasma", props: {} }],
      model: { settings: { depth: 0.2, wireframe: "wire" }, svg },
      name: "Glass mark",
    });
    expect(piece?.model).toEqual({
      settings: { depth: 0.2, wireframe: "wire" },
      svg,
    });
    // The shader it was saved over, kept so it plays behind it.
    expect(piece?.layers.map((l) => l.name)).toEqual(["Plasma"]);
    expect(piece && isKitModel(piece)).toBe(true);
  });

  it("needs no shader behind it", () => {
    const piece = cleanKitShader({
      id: "m2",
      layers: [],
      model: { settings: {}, svg },
      name: "Plain mark",
    });
    expect(piece?.layers).toEqual([]);
    expect(piece && isKitModel(piece)).toBe(true);
  });

  it("is dropped without a real SVG, or with too much", () => {
    expect(
      cleanKitShader({
        id: "m",
        model: { settings: {}, svg: "nope" },
        name: "M",
      })
    ).toBeNull();
    expect(
      cleanKitShader({
        id: "m",
        model: { settings: {}, svg: `<svg>${"x".repeat(200_001)}</svg>` },
        name: "M",
      })
    ).toBeNull();
  });
});
