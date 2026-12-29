import { describe, expect, it } from "vitest";
import {
  groundBehind,
  withAutoGrounds,
} from "../../../boards/creative/groundBehind";
import { BLANK_ITEM } from "../../../components/admin/boardEditor/placement";
import type { LogoEntry } from "../../../config/brandKit";
import type { BoardItem } from "../../../types";

const logo = (label: string, extra: Partial<LogoEntry> = {}): LogoEntry => ({
  clearSpace: 0.5,
  label,
  minWidth: 96,
  rules: "",
  url: `https://x/${label}.svg`,
  ...extra,
});
const logos = [
  logo("mark", { chosenFor: "light" }),
  logo("mark-white", { chosenFor: "dark" }),
];

const item = (extra: Partial<BoardItem>): BoardItem =>
  ({
    ...BLANK_ITEM,
    height: 100,
    width: 100,
    x: 0,
    y: 0,
    z: 0,
    ...extra,
  }) as BoardItem;

const frame = item({ height: 400, id: "f", kind: "frame", width: 400 });
const shape = (id: string, fill: string, z: number, extra = {}) =>
  item({
    config: { fill, stroke: "#00000000", strokeWidth: 0, tool: "rect" },
    height: 400,
    id,
    kind: "drawing",
    width: 400,
    z,
    ...extra,
  });
const logoLayer = (config: Record<string, unknown>, z = 5) =>
  item({
    config,
    id: "logo",
    imageUrl: "https://x/mark.svg",
    kind: "reference",
    thumbUrl: "https://x/mark.svg",
    x: 50,
    y: 50,
    z,
  });

describe("the ground behind a layer", () => {
  it("is light on an empty artboard", () => {
    const l = logoLayer({});
    expect(groundBehind(l, [l])).toBe("light");
  });

  it("is dark on a navy background", () => {
    const bg = shape("bg", "#0b1f3a", 0);
    const l = logoLayer({});
    expect(groundBehind(l, [bg, l])).toBe("dark");
  });

  it("takes the topmost shape under the layer's centre", () => {
    const bg = shape("bg", "#000000", 0);
    const band = shape("band", "#ffffff", 1, { height: 200 });
    const l = logoLayer({});
    expect(groundBehind(l, [bg, band, l])).toBe("light");
  });

  it("skips a clear shape and shapes above the layer", () => {
    const bg = shape("bg", "#111111", 0);
    const clear = shape("clear", "#ffffff00", 1);
    const l = logoLayer({}, 2);
    const over = shape("over", "#ffffff", 3);
    expect(groundBehind(l, [bg, clear, l, over])).toBe("dark");
  });
});

describe("Auto logos follow the ground", () => {
  it("gives an Auto logo the dark picture on a dark background", () => {
    const items = [
      frame,
      shape("bg", "#111111", 0),
      logoLayer({ kitLogo: { auto: true, ground: "light", kitId: "k1" } }),
    ];
    const next = withAutoGrounds(items, "f", "k1", logos);
    const moved = next.find((i) => i.id === "logo");
    expect(moved?.imageUrl).toBe("https://x/mark-white.svg");
    expect(moved?.config).toEqual({
      kitLogo: { auto: true, ground: "dark", kitId: "k1" },
    });
  });

  it("leaves a fixed Light logo alone", () => {
    const items = [
      frame,
      shape("bg", "#111111", 0),
      logoLayer({ kitLogo: { ground: "light", kitId: "k1" } }),
    ];
    expect(withAutoGrounds(items, "f", "k1", logos)).toBe(items);
  });

  it("returns the same list when nothing moved", () => {
    const items = [
      frame,
      logoLayer({ kitLogo: { auto: true, ground: "light", kitId: "k1" } }),
    ];
    expect(withAutoGrounds(items, "f", "k1", logos)).toBe(items);
  });
});

describe("the frame's own colour behind a layer", () => {
  it("decides when no shape is under the layer", () => {
    const l = logoLayer({});
    const dark = { ...frame, config: { fill: "#101820" } };
    expect(groundBehind(l, [l], dark)).toBe("dark");
    const token = { ...frame, config: { fill: "var(--kit-ink, #0a0a0a)" } };
    expect(groundBehind(l, [l], token)).toBe("dark");
    expect(
      groundBehind(l, [l], { ...frame, config: { fill: "#fafafa" } })
    ).toBe("light");
  });

  it("is under any shape behind the layer", () => {
    const l = logoLayer({});
    const dark = { ...frame, config: { fill: "#101820" } };
    expect(groundBehind(l, [shape("bg", "#ffffff", 0), l], dark)).toBe("light");
  });
});
