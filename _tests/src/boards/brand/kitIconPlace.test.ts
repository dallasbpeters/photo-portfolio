import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PaletteEntry } from "../../../../config/brandKit.js";
import { cleanKitIcons, type KitIconSet } from "../../../../config/kitIcons.js";

const { upload } = vi.hoisted(() => ({
  upload: vi.fn(async () => "https://blob.example/icon.svg"),
}));

vi.mock("../../../../src/services/svgUpload", () => ({
  uploadSvgText: upload,
}));
vi.mock("../../../../src/services/portfolioService", () => ({
  getAuthToken: () => "token",
  uploadPath: () => "/api/upload",
}));

const { ICON_PLACED_SIDE, iconUrl, iconUrlNow, inlineIconUrl, kitIconFile } =
  await import("../../../../src/boards/brand/kitIconPlace");

const palette = [
  { id: "a", name: "Paper", role: "background", value: "#f7f5ef" },
  { id: "b", name: "Ink", role: "ink", value: "#141414" },
  { id: "c", name: "Mint", role: "accent", value: "#00ab8c" },
] as PaletteEntry[];

const iconSet = (parts: number): KitIconSet => {
  const set = cleanKitIcons({
    cap: "square",
    grid: 24,
    icons: [
      {
        accent: [1],
        color: "#006733",
        group: "Features",
        name: "search",
        parts: Array.from({ length: parts }, (_, i) => ({
          attrs: { cx: String(i), cy: "11", r: "8" },
          tag: "circle",
        })),
      },
    ],
    join: "miter",
    label: "Square-cut line",
    rules: "",
    stroke: 1.75,
  });
  if (!set) {
    throw new Error("no set");
  }
  return set;
};

describe("kitIconFile", () => {
  const set = iconSet(2);
  const [icon] = set.icons;
  if (!icon) {
    throw new Error("no icon");
  }

  it("draws the line in the kit's ink on a light ground", () => {
    const svg = kitIconFile(set, icon, palette, "light");
    expect(svg).toContain('<circle cx="0" cy="11" r="8" stroke="#141414"');
    expect(svg).toContain(
      `width="${ICON_PLACED_SIDE}" height="${ICON_PLACED_SIDE}"`
    );
  });

  it("draws the line in the kit's paper on a dark ground, accent kept", () => {
    const svg = kitIconFile(set, icon, palette, "dark");
    expect(svg).toContain('<circle cx="0" cy="11" r="8" stroke="#f7f5ef"');
    expect(svg).toContain('<circle cx="1" cy="11" r="8" stroke="#006733"');
  });
});

describe("iconUrl", () => {
  beforeEach(() => upload.mockClear());

  it("keeps a small icon inside the item, uploading nothing", async () => {
    const set = iconSet(2);
    const [icon] = set.icons;
    if (!icon) {
      throw new Error("no icon");
    }
    const svg = kitIconFile(set, icon, palette, "light");
    const url = await iconUrl(svg);
    expect(url.startsWith("data:image/svg+xml")).toBe(true);
    expect(iconUrlNow(svg)).toBe(url);
    expect(upload).not.toHaveBeenCalled();
  });

  it("stores an icon too long to keep inline, once", async () => {
    const set = iconSet(24);
    const [icon] = set.icons;
    if (!icon) {
      throw new Error("no icon");
    }
    const svg = kitIconFile(set, icon, palette, "light");
    expect(inlineIconUrl(svg)).toBeNull();
    expect(iconUrlNow(svg)).toBeNull();
    const [a, b] = await Promise.all([iconUrl(svg), iconUrl(svg)]);
    expect(a).toBe("https://blob.example/icon.svg");
    expect(b).toBe(a);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(iconUrlNow(svg)).toBe(a);
  });
});
