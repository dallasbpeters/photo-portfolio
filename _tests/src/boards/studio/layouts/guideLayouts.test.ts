import { describe, expect, it } from "vitest";
import { fontReady } from "../../../../../src/boards/studio/generators/vectorType";
import type { BrandCopy } from "../../../../../src/boards/studio/layouts/brandCopy";
import {
  GUIDE_LAYOUTS,
  guideLayoutsTool,
} from "../../../../../src/boards/studio/layouts/guideLayouts";
import { layoutFrame } from "../../../../../src/boards/studio/layouts/layoutFrame";
import { defaultsOf } from "../../../../../src/boards/studio/tools";

const COLORS = [
  { name: "Primary", value: "#0048b0" },
  { name: "Accent", value: "#00c298" },
  { name: "Ink", value: "#d6d6d6" },
  { name: "Background", value: "#101010" },
  { name: "Signal", value: "#ff5a36" },
];

const brand: BrandCopy = {
  bodyFont: null,
  colors: COLORS,
  contact: {
    address: null,
    company: "Dallas Peters Design",
    email: "studio@dallaspeters.com",
    name: "Dallas Peters",
    phone: null,
    title: "Designer",
  },
  cta: null,
  handle: "dallaspeters",
  headFont: null,
  headline: "Made, not designed.",
  headUpper: false,
  headWeight: null,
  logoOnDark: null,
  logoUrl: null,
  name: "dallaspeters.com",
  photoUrl: null,
  sentences: [],
  site: "dallaspeters.com",
  tagline: "Design and photographs",
  voice: "Plain words. Short sentences.",
};

const SHAPES = [
  { height: 1080, width: 1920 },
  { height: 1350, width: 1080 },
  { height: 1080, width: 1080 },
];

const parse = (svg: string) =>
  new DOMParser().parseFromString(svg, "image/svg+xml");

describe("brand guideline pages", () => {
  it("has a cover, logo, color, type, voice, and left and right splits", () => {
    expect(GUIDE_LAYOUTS.map((l) => l.id)).toEqual([
      "guide-cover",
      "guide-logo",
      "guide-color",
      "guide-type",
      "guide-voice",
      "guide-split-left",
      "guide-split-right",
      "guide-card",
      "guide-letterhead",
      "guide-divider",
      "guide-contents",
      "guide-typeface",
      "guide-proportions",
      "guide-values",
      "guide-photography",
      "guide-misuse",
      "guide-closing",
    ]);
    expect(guideLayoutsTool.group).toBe("Layouts");
  });

  it("fills the color page with the kit's swatches: touching, square, to the edges", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    for (const size of SHAPES) {
      const v = {
        ...defaultsOf(guideLayoutsTool.params),
        layout: "guide-color",
      };
      const ctx = {
        ...size,
        brand,
        image: null,
        palette: COLORS.map((c) => c.value),
      };
      const doc = parse(guideLayoutsTool.render(v, ctx));
      const swatches = [...doc.querySelectorAll("rect")].filter((r) =>
        COLORS.some((c) => c.value === r.getAttribute("fill"))
      );
      // The ground is one of the colors too; the swatches are the rest.
      const cells = swatches.filter((r) => Number(r.getAttribute("y")) > 0);
      expect(cells.length, `${size.width}`).toBe(COLORS.length);
      for (const r of cells) {
        expect(r.hasAttribute("rx")).toBe(false);
      }
      const right = Math.max(
        ...cells.map(
          (r) => Number(r.getAttribute("x")) + Number(r.getAttribute("width"))
        )
      );
      const bottom = Math.max(
        ...cells.map(
          (r) => Number(r.getAttribute("y")) + Number(r.getAttribute("height"))
        )
      );
      const left = Math.min(...cells.map((r) => Number(r.getAttribute("x"))));
      expect(left).toBe(0);
      expect(Math.round(right)).toBe(size.width);
      expect(Math.round(bottom)).toBe(size.height);
      // No gap: the cells' area covers the grid (a hair of overlap allowed).
      const top = Math.min(...cells.map((r) => Number(r.getAttribute("y"))));
      const area = cells.reduce(
        (sum, r) =>
          sum +
          Number(r.getAttribute("width")) * Number(r.getAttribute("height")),
        0
      );
      expect(area).toBeGreaterThanOrEqual(size.width * (size.height - top) - 1);
    }
  });

  it("labels each swatch with its name and hex as editable text on a frame", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    const c = await layoutFrame({
      ctx: {
        brand,
        height: 1080,
        image: null,
        palette: COLORS.map((x) => x.value),
        width: 1920,
      },
      pictureUrl: null,
      title: "Color",
      tool: guideLayoutsTool,
      upload: () => Promise.resolve("https://blob.test/x.svg"),
      values: {
        ...defaultsOf(guideLayoutsTool.params),
        layout: "guide-color",
      },
    });
    const bodies = c.items.filter((i) => i.kind === "text").map((i) => i.body);
    for (const { name, value } of COLORS) {
      expect(bodies).toContain(name);
      expect(bodies.some((b) => b?.startsWith(value.toUpperCase()))).toBe(true);
    }
    const shapes = c.items.filter((i) => i.kind !== "text");
    expect(shapes.length).toBeGreaterThanOrEqual(COLORS.length);
  });
});

describe("the cover's color band", () => {
  const ctx = {
    brand,
    height: 1080,
    image: null,
    palette: COLORS.map((c) => c.value),
    width: 1920,
  };
  const bands = (v: Record<string, unknown>) =>
    [
      ...parse(
        guideLayoutsTool.render(
          {
            ...defaultsOf(guideLayoutsTool.params),
            layout: "guide-cover",
            ...v,
          },
          ctx
        )
      ).querySelectorAll("rect"),
    ]
      .filter(
        (r) =>
          Number(r.getAttribute("width")) === 1920 ||
          Number(r.getAttribute("height")) === 1080
      )
      .filter(
        (r) =>
          !(
            Number(r.getAttribute("width")) === 1920 &&
            Number(r.getAttribute("height")) === 1080
          )
      );

  it("moves, thickens, recolors and hides with its settings", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    const [top] = bands({});
    expect(Number(top?.getAttribute("y"))).toBe(0);
    const [left] = bands({ coverBar: "left", coverBarSize: 4 });
    expect(Number(left?.getAttribute("height"))).toBe(1080);
    expect(Number(left?.getAttribute("width"))).toBeCloseTo(4 * 19.2, 0);
    const [colored] = bands({ decorColor: "#ff00aa" });
    expect(colored?.getAttribute("fill")).toBe("#ff00aa");
    expect(bands({ coverBar: "none" })).toHaveLength(0);
  });
});

describe("the business card page's own settings", () => {
  const ctx = {
    brand,
    height: 900,
    image: null,
    palette: COLORS.map((c) => c.value),
    width: 1600,
  };
  const draw = (v: Record<string, unknown>) =>
    guideLayoutsTool.render(
      { ...defaultsOf(guideLayoutsTool.params), layout: "guide-card", ...v },
      ctx
    );

  it("offers every card setting on the card page, and none elsewhere", () => {
    const shown = (layout: string) =>
      guideLayoutsTool.params
        .filter((p) => !p.when || p.when({ layout }))
        .map((p) => p.key);
    for (const key of [
      "cardName",
      "cardTitle",
      "cardColor",
      "email",
      "showEmail",
      "printAlign",
      "logoPlace",
      "logoSize",
      "cardBar",
      "backGround",
      "backLogoSize",
    ]) {
      expect(shown("guide-card"), key).toContain(key);
      expect(shown("guide-cover"), key).not.toContain(key);
    }
    expect(shown("guide-letterhead")).toContain("headerLayout");
    expect(shown("guide-card")).not.toContain("headerLayout");
  });

  it("draws the card as set: its color, its lines, its back", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    const plain = draw({});
    expect(draw({ cardColor: "#123456" })).toContain('fill="#123456"');
    expect(draw({ showEmail: false })).not.toBe(plain);
    expect(draw({ printAlign: "center" })).not.toBe(plain);
    expect(draw({ cardBar: "top" })).not.toBe(plain);
    expect(draw({ backGround: "ink" })).not.toBe(plain);
  });
});

describe("a brand's contact lines", () => {
  it("reads them from the kit's references, and leaves the rest empty", async () => {
    const { EMPTY_KIT } = await import("../../../../../config/brandKit");
    const { brandCopyOf } = await import(
      "../../../../../src/boards/studio/layouts/brandCopy"
    );
    const kit = {
      name: "viaskai",
      resolvedDoc: {
        ...EMPTY_KIT,
        references: [
          {
            body: "NAME: Vin Gokhale\nTITLE: Founder\nCOMPANY: Viaskai Ltd\nEMAIL: founder@viask.ai",
            date: "",
            id: "r",
            source: "",
            title: "Contact",
          },
        ],
      },
    } as never;
    const b = brandCopyOf(kit);
    expect(b.contact).toEqual({
      address: null,
      company: "Viaskai Ltd",
      email: "founder@viask.ai",
      name: "Vin Gokhale",
      phone: null,
      title: "Founder",
    });
    const { stationeryWords } = await import(
      "../../../../../src/boards/studio/layouts/guidePrint"
    );
    const words = stationeryWords({ brand: b, v: {} } as never);
    expect(words).toMatchObject({
      address: "",
      email: "founder@viask.ai",
      name: "Vin Gokhale",
      phone: "",
      title: "Founder",
    });
  });
});
