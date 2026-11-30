import { afterEach, describe, expect, it } from "vitest";
import { MockupStage } from "../../../../../src/boards/studio/mockup/mockupScene";
import {
  MOCKUP_DEFAULTS,
  MOCKUP_KINDS,
  type MockupSettings,
  mockupSettingsFrom,
  withKind,
} from "../../../../../src/boards/studio/mockup/settings";

/** A flat picture of one color, as a data URL, `w` × `h`. */
const swatch = (color: string, w = 300, h = 600): string => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
  }
  return canvas.toDataURL("image/png");
};

const pixelsOf = async (blob: Blob) => {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("no 2d context");
  }
  ctx.drawImage(bitmap, 0, 0);
  return {
    at: (x: number, y: number) =>
      [...ctx.getImageData(x, y, 1, 1).data] as [
        number,
        number,
        number,
        number,
      ],
    height: bitmap.height,
    width: bitmap.width,
  };
};

const FRONT: Partial<MockupSettings> = {
  background: "color",
  bgColor: "#ffffff",
  rotX: 0,
  rotY: 0,
  rotZ: 0,
  shadow: "none",
};

/** A GPU canvas is slow while the rest of the suite runs beside it. */
const GPU_TIMEOUT = 60_000;

let stage: MockupStage | null = null;
let host: HTMLCanvasElement | null = null;
afterEach(() => {
  stage?.dispose();
  stage = null;
  host?.remove();
});

const makeStage = () => {
  host = document.createElement("canvas");
  host.style.width = "300px";
  host.style.height = "300px";
  document.body.append(host);
  stage = new MockupStage(host);
  stage.resize(300, 300);
  return stage;
};

describe("mockup settings", () => {
  it("reads back what it wrote, and repairs what it cannot read", () => {
    const made = { ...MOCKUP_DEFAULTS, kind: "laptop" as const, lid: 120 };
    expect(mockupSettingsFrom(JSON.stringify(made))).toEqual(made);
    expect(mockupSettingsFrom("not json")).toEqual(MOCKUP_DEFAULTS);
    const odd = mockupSettingsFrom({ fov: 900, kind: "toaster", rotY: "x" });
    expect(odd.kind).toBe(MOCKUP_DEFAULTS.kind);
    expect(odd.fov).toBe(70);
    expect(odd.rotY).toBe(MOCKUP_DEFAULTS.rotY);
  });

  it("keeps a merch color and surface, and repairs bad ones", () => {
    const made = {
      ...MOCKUP_DEFAULTS,
      color: "#1f3b2c",
      finish: "white" as const,
      kind: "mug" as const,
      surface: "oak" as const,
    };
    expect(mockupSettingsFrom(JSON.stringify(made))).toEqual(made);
    const odd = mockupSettingsFrom({ color: "green", surface: "lava" });
    expect(odd.color).toBe(MOCKUP_DEFAULTS.color);
    expect(odd.surface).toBe("none");
  });

  it("gives each object a finish it comes in", () => {
    for (const k of MOCKUP_KINDS) {
      const next = withKind({ ...MOCKUP_DEFAULTS, finish: "oak" }, k.id);
      expect(k.finishes).toContain(next.finish);
    }
  });
});

describe("mockup stage", () => {
  it("draws every object at the size asked, the picture on it", {
    timeout: GPU_TIMEOUT,
  }, async () => {
    const s = makeStage();
    await s.setPicture(swatch("#ff0000"));
    for (const k of MOCKUP_KINDS) {
      s.apply({ ...withKind(MOCKUP_DEFAULTS, k.id), ...FRONT, lid: 90 });
      // biome-ignore lint/performance/noAwaitInLoops: one GPU canvas, in turn
      const px = await pixelsOf(await s.snapshot(400, 300));
      expect(px.width).toBe(400);
      expect(px.height).toBe(300);
      // Somewhere on the object the picture shows, red: across the middle
      // for most, at the head of the sheet for a letterhead.
      let red = 0;
      for (let y = 4; y < 300; y += 4) {
        for (let x = 0; x < 400; x += 4) {
          const [r, g, b] = px.at(x, y);
          if (r > 180 && g < 80 && b < 80) {
            red += 1;
          }
        }
      }
      expect(
        red,
        `${k.id} shows its picture: ${px.at(200, 150).join(",")}`
      ).toBeGreaterThan(3);
      // The corner is the background, white.
      expect(px.at(2, 2).slice(0, 3)).toEqual([255, 255, 255]);
    }
  });

  it("casts a shadow on the surface when asked, and none when not", {
    timeout: GPU_TIMEOUT,
  }, async () => {
    const s = makeStage();
    await s.setPicture(swatch("#ffffff", 400, 400));
    const shot = async (shadow: MockupSettings["shadow"]) => {
      s.apply({
        ...withKind(MOCKUP_DEFAULTS, "card"),
        ...FRONT,
        lift: 0.4,
        lightAngle: 315,
        shadow,
        shadowStrength: 0.8,
      });
      const px = await pixelsOf(await s.snapshot(300, 300));
      // Below and to the right of the card, where a light from the upper
      // left throws its shadow.
      let dark = 0;
      for (let y = 150; y < 300; y += 3) {
        for (let x = 150; x < 300; x += 3) {
          if (px.at(x, y)[0] < 230) {
            dark += 1;
          }
        }
      }
      return dark;
    };
    expect(await shot("none")).toBe(0);
    expect(await shot("soft")).toBeGreaterThan(20);
  });

  it("leaves the background clear for a transparent picture", {
    timeout: GPU_TIMEOUT,
  }, async () => {
    const s = makeStage();
    await s.setPicture(swatch("#00ff00"));
    s.apply({ ...MOCKUP_DEFAULTS, ...FRONT, background: "clear" });
    const px = await pixelsOf(await s.snapshot(200, 200));
    expect(px.at(1, 1)[3]).toBe(0);
  });

  it("takes the picture's shape for print", {
    timeout: GPU_TIMEOUT,
  }, async () => {
    const s = makeStage();
    const aspect = await s.setPicture(swatch("#0000ff", 800, 400));
    expect(aspect).toBeCloseTo(2, 3);
  });
});
