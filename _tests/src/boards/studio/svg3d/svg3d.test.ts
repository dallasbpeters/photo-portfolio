import { describe, expect, it } from "vitest";
import {
  SVG3D_DEFAULTS,
  settingsFrom,
} from "../../../../../src/boards/studio/svg3d/settings";
import {
  SHAPE_SIZE,
  SvgShapeError,
  shapesOf,
  svgSolid,
} from "../../../../../src/boards/studio/svg3d/svgGeometry";
import { Svg3dStage } from "../../../../../src/boards/studio/svg3d/svgScene";

const SQUARE_WITH_HOLE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><path fill-rule="evenodd" d="M0 0H200V100H0Z M80 30H120V70H80Z"/></svg>';

describe("an SVG as a solid", () => {
  it("keeps holes", () => {
    const shapes = shapesOf(SQUARE_WITH_HOLE);
    expect(shapes).toHaveLength(1);
    expect(shapes[0]?.holes).toHaveLength(1);
  });

  it("is centred, its larger side SHAPE_SIZE, as deep as asked", () => {
    const solid = svgSolid(SQUARE_WITH_HOLE, { bevel: 0, depth: 0.1 });
    const box = solid.boundingBox;
    expect(box).not.toBeNull();
    if (!box) {
      return;
    }
    expect(box.max.x - box.min.x).toBeCloseTo(SHAPE_SIZE, 3);
    expect(box.max.y - box.min.y).toBeCloseTo(SHAPE_SIZE / 2, 3);
    // Depth is a part of the shape's larger side.
    expect(box.max.z - box.min.z).toBeCloseTo(SHAPE_SIZE * 0.1, 3);
    expect(box.max.x + box.min.x).toBeCloseTo(0, 3);
    expect(box.max.y + box.min.y).toBeCloseTo(0, 3);
  });

  it("faces point outward after the y flip", () => {
    // The front cap of a flat solid: its normals point at the viewer (+z)
    // on the face nearest the viewer. Inside-out faces would point away.
    const solid = svgSolid(SQUARE_WITH_HOLE, { bevel: 0, depth: 0.1 });
    solid.computeVertexNormals();
    const pos = solid.attributes.position;
    const nor = solid.attributes.normal;
    const box = solid.boundingBox;
    if (!(pos && nor && box)) {
      throw new Error("no geometry");
    }
    let front = 0;
    for (let i = 0; i < pos.count; i += 1) {
      if (Math.abs(pos.getZ(i) - box.max.z) < 1e-4 && nor.getZ(i) > 0.9) {
        front += 1;
      }
    }
    expect(front).toBeGreaterThan(0);
  });

  it("refuses an SVG with only strokes, saying what to do", () => {
    const strokes =
      '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0L10 10" fill="none" stroke="black"/></svg>';
    expect(() => shapesOf(strokes)).toThrow(SvgShapeError);
  });
});

describe("settings off a recipe", () => {
  it("fill what is missing and drop what is wrong", () => {
    const s = settingsFrom(
      JSON.stringify({ background: "x", color: "red", depth: 0.3 })
    );
    expect(s.depth).toBe(0.3);
    expect(s.color).toBe(SVG3D_DEFAULTS.color);
    expect(s.background).toBe("color");
    expect(s.ior).toBe(SVG3D_DEFAULTS.ior);
  });

  it("survive text that is not JSON", () => {
    expect(settingsFrom("not json")).toEqual(SVG3D_DEFAULTS);
  });
});

/** How much of a PNG is painted (alpha above zero), 0–1. */
const coverage = async (blob: Blob): Promise<number> => {
  const bitmap = await createImageBitmap(blob);
  const read = document.createElement("canvas");
  read.width = bitmap.width;
  read.height = bitmap.height;
  const ctx = read.getContext("2d");
  ctx?.drawImage(bitmap, 0, 0);
  const data = ctx?.getImageData(0, 0, read.width, read.height).data ?? [];
  let painted = 0;
  for (let i = 3; i < data.length; i += 4) {
    if ((data[i] ?? 0) > 0) {
      painted += 1;
    }
  }
  return painted / (read.width * read.height);
};

describe("the stage", () => {
  const withStage = async (run: (stage: Svg3dStage) => Promise<void>) => {
    const canvas = document.createElement("canvas");
    canvas.style.width = "200px";
    canvas.style.height = "200px";
    document.body.append(canvas);
    const stage = new Svg3dStage(canvas);
    try {
      await run(stage);
    } finally {
      stage.dispose();
      canvas.remove();
    }
  };

  it("draws a PNG at the size asked", async () => {
    await withStage(async (stage) => {
      stage.setShape(SQUARE_WITH_HOLE, 0.2, 0.01);
      stage.apply(SVG3D_DEFAULTS);
      const blob = await stage.snapshot(320, 180);
      expect(blob.type).toBe("image/png");
      const bitmap = await createImageBitmap(blob);
      expect([bitmap.width, bitmap.height]).toEqual([320, 180]);
    });
  });

  const LOOKS = {
    glass: { metalness: 0, roughness: 0.05, transmission: 1 },
    solid: { metalness: 0, roughness: 0.8, transmission: 0 },
  };
  for (const [name, look] of Object.entries(LOOKS)) {
    it(`paints the ${name} solid, and leaves the rest clear`, async () => {
      await withStage(async (stage) => {
        stage.setShape(SQUARE_WITH_HOLE, 0.2, 0.01);
        stage.apply({ ...SVG3D_DEFAULTS, ...look, background: "transparent" });
        const painted = await coverage(await stage.snapshot(320, 180));
        expect(painted).toBeGreaterThan(0.05);
        expect(painted).toBeLessThan(0.95);
      });
    });
  }
});

describe("the wireframe", () => {
  it("reads its settings back, and falls back for anything else", () => {
    const s = settingsFrom({
      wireColor: "#112233",
      wireframe: "both",
      wireStyle: "edges",
      wireWidth: 7,
    });
    expect([s.wireframe, s.wireStyle, s.wireColor, s.wireWidth]).toEqual([
      "both",
      "edges",
      "#112233",
      7,
    ]);
    const bad = settingsFrom({ wireframe: "maybe", wireStyle: "lace" });
    expect([bad.wireframe, bad.wireStyle]).toEqual(["off", "mesh"]);
  });

  it("draws lines in place of the solid, or over it", () => {
    const canvas = document.createElement("canvas");
    const stage = new Svg3dStage(canvas);
    stage.resize(64, 64);
    for (const wireframe of ["wire", "both"] as const) {
      for (const wireStyle of ["mesh", "edges"] as const) {
        stage.setShape(SQUARE_WITH_HOLE, 0.1, 0.01, wireStyle, wireframe);
        stage.apply({ ...SVG3D_DEFAULTS, wireframe, wireStyle });
        stage.render();
      }
    }
    stage.dispose();
  });
});

describe("the GLB", () => {
  it("is a binary glTF of the solid", async () => {
    const stage = new Svg3dStage(document.createElement("canvas"));
    stage.setShape(SQUARE_WITH_HOLE, 0.1, 0.01);
    stage.apply(SVG3D_DEFAULTS);
    const blob = await stage.glb();
    const head = new Uint8Array(await blob.arrayBuffer()).slice(0, 4);
    expect(new TextDecoder().decode(head)).toBe("glTF");
    expect(blob.size).toBeGreaterThan(1000);
    stage.dispose();
  });
});

describe("a shader behind", () => {
  it("is kept as the background, by its kit id", () => {
    const s = settingsFrom({ background: "shader", bgShader: "glow-1" });
    expect([s.background, s.bgShader]).toEqual(["shader", "glow-1"]);
    expect(settingsFrom({ bgShader: "<bad id>" }).bgShader).toBe("");
  });
});
