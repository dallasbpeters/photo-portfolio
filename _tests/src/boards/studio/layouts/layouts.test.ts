import { describe, expect, it } from "vitest";
import { fontReady } from "../../../../../src/boards/studio/generators/vectorType";
import {
  brandCopyOf,
  unshout,
} from "../../../../../src/boards/studio/layouts/brandCopy";
import {
  BRAND_LAYOUTS,
  brandLayoutsTool,
} from "../../../../../src/boards/studio/layouts/brandLayouts";
import { contrast } from "../../../../../src/boards/studio/layouts/colorMath";
import { DECOR_OPTIONS } from "../../../../../src/boards/studio/layouts/decor";
import {
  GUIDE_LAYOUTS,
  guideLayoutsTool,
} from "../../../../../src/boards/studio/layouts/guideLayouts";
import { wrapLines } from "../../../../../src/boards/studio/layouts/layoutKit";
import { rolesFor } from "../../../../../src/boards/studio/layouts/layoutRoles";
import { wordFor } from "../../../../../src/boards/studio/layouts/layoutTool";
import { MORE_LAYOUTS } from "../../../../../src/boards/studio/layouts/moreLayouts";
import {
  SOCIAL_LAYOUTS,
  socialLayoutsTool,
} from "../../../../../src/boards/studio/layouts/socialLayouts";
import {
  DEFAULT_PALETTE,
  defaultsOf,
} from "../../../../../src/boards/studio/tools";
import type { BrandKit } from "../../../../../src/services/brandKitService";

const parse = (svg: string) =>
  new DOMParser().parseFromString(svg, "image/svg+xml");

const SIZES = [
  { height: 1080, width: 1080 },
  { height: 1920, width: 1080 },
  { height: 396, width: 1584 },
];

describe("layout colors", () => {
  it("never sets the text in a color that can't be read on its ground", () => {
    for (const theme of ["light", "dark", "brand"]) {
      const c = rolesFor(DEFAULT_PALETTE, theme);
      expect(contrast(c.ink, c.ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.accent, c.ground)).toBeGreaterThanOrEqual(2);
    }
  });

  it("takes picked colors in the order given", () => {
    const c = rolesFor(["#111111", "#eeeeee", "#ff0000"], "picked");
    expect([c.ground, c.ink, c.accent]).toEqual([
      "#111111",
      "#eeeeee",
      "#ff0000",
    ]);
  });
});

describe("wrapLines", () => {
  it("breaks at the width and keeps the line breaks it was given", () => {
    const measure = (t: string) => t.length;
    expect(wrapLines(measure, "aa bb cc\ndd", 5)).toEqual([
      "aa bb",
      "cc",
      "dd",
    ]);
  });
});

describe("layout tools", () => {
  const cases = [
    { layouts: [...SOCIAL_LAYOUTS, ...MORE_LAYOUTS], tool: socialLayoutsTool },
    { layouts: BRAND_LAYOUTS, tool: brandLayoutsTool },
    { layouts: GUIDE_LAYOUTS, tool: guideLayoutsTool },
  ];

  it("draws every layout as valid SVG at every shape, with its words in", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    for (const { layouts, tool } of cases) {
      for (const layout of layouts) {
        for (const size of SIZES) {
          const look = tool.looks?.find((l) => l.name === layout.label);
          const values = { ...defaultsOf(tool.params), ...look?.values };
          const ctx = { ...size, image: null, palette: DEFAULT_PALETTE };
          const svg = tool.render(values, ctx);
          const doc = parse(svg);
          expect(doc.querySelector("parsererror"), layout.id).toBeNull();
          expect(doc.documentElement.getAttribute("width")).toBe(
            String(size.width)
          );
          // The headline is set as outlines, so there is a path for it.
          expect(
            doc.querySelectorAll("path").length,
            layout.id
          ).toBeGreaterThan(0);
          expect(tool.render(values, ctx), layout.id).toBe(svg);
        }
      }
    }
  });

  it("lists under Layouts, each layout as a look and again dressed", () => {
    for (const { layouts, tool } of cases) {
      expect(tool.group).toBe("Layouts");
      for (const l of layouts) {
        const looks = tool.looks?.filter((x) => x.values.layout === l.id);
        expect(looks?.length, l.id).toBe(2);
      }
    }
    expect(SOCIAL_LAYOUTS.length + MORE_LAYOUTS.length).toBeGreaterThanOrEqual(
      22
    );
  });

  it("draws every decoration", async () => {
    await fontReady("DM Sans", 800);
    const ctx = {
      height: 600,
      image: null,
      palette: DEFAULT_PALETTE,
      width: 600,
    };
    for (const { value } of DECOR_OPTIONS) {
      const v = { ...defaultsOf(socialLayoutsTool.params), decor: value };
      const doc = parse(socialLayoutsTool.render(v, ctx));
      expect(doc.querySelector("parsererror"), value).toBeNull();
    }
  });
});

const KIT = {
  name: "Unruly Chain",
  resolvedDoc: {
    logos: [
      { label: "unruly-dark.svg", url: "https://x.test/dark.svg" },
      { label: "unruly-light-on-dark.svg", url: "https://x.test/light.svg" },
    ],
    onBrand: ["https://x.test/glyph.svg", "https://x.test/cover.jpg"],
    palette: [],
    references: [
      {
        body: "Back cover.\nHEADLINE: AI reveals what organizations actually are.",
      },
    ],
    scans: [
      {
        components: [
          { name: "button-primary", sample: "EXPLORE THE BOOK" },
          {
            name: "nav",
            sample: "UNRULY CHAIN BOOKS FOR A MORE INTERESTING TOMORROW",
          },
        ],
      },
    ],
    typefaces: [
      { name: "Alt Gothic", ref: "a:kit:alt-gothic", role: "headline" },
      { name: "Public Sans", ref: "g:Public Sans", role: "body" },
    ],
    typeScale: {
      styles: [{ case: "uppercase", face: "headline", weight: 900 }],
    },
    voice:
      "These are published under the Unruly Chain imprint. The unifying thread is institutional authority losing its monopoly on competence.",
    websites: ["https://www.unrulychain.com"],
  },
} as unknown as BrandKit;

describe("brand copy", () => {
  const b = brandCopyOf(KIT);

  it("reads the brand's words, type and pictures from its kit", () => {
    expect(b.tagline).toBe("Books for a more interesting tomorrow");
    expect(b.cta).toBe("Explore the book");
    expect(b.headline).toBe("AI reveals what organizations actually are.");
    expect(b.site).toBe("unrulychain.com");
    expect(b.sentences[0]?.startsWith("These are published")).toBe(true);
    // An Adobe face can't be outlined: the kit's Google face sets it instead.
    expect(b.headFont).toBe("g:Public Sans");
    expect(b.bodyFont).toBe("g:Public Sans");
    expect([b.headUpper, b.headWeight]).toEqual([true, 900]);
    expect(b.logoUrl).toBe("https://x.test/dark.svg");
    expect(b.logoOnDark).toBe("https://x.test/light.svg");
    expect(b.photoUrl).toBe("https://x.test/cover.jpg");
    expect(unshout("EXPLORE THE BOOK")).toBe("Explore the book");
  });

  it("fills empty lines with the brand's words; typed words win; a space hides", () => {
    const announce = SOCIAL_LAYOUTS.find((l) => l.id === "announce");
    const event = SOCIAL_LAYOUTS.find((l) => l.id === "event");
    expect(wordFor(announce, "headline", "", b)).toBe(b.headline);
    // A layout made with a button shows the brand's call to action.
    expect(wordFor(announce, "cta", "", b)).toBe(b.cta);
    // A layout made without one shows none.
    expect(
      wordFor(
        SOCIAL_LAYOUTS.find((l) => l.id === "quote"),
        "cta",
        "",
        b
      )
    ).toBe("");
    expect(wordFor(announce, "cta", "Shop", b)).toBe("Shop");
    expect(wordFor(announce, "handle", "", b)).toBe("unrulychain.com");
    expect(wordFor(announce, "headline", "Typed", b)).toBe("Typed");
    expect(wordFor(announce, "kicker", " ", b)).toBe("");
    // An event's date is the layout's own sample, not the brand's name.
    expect(wordFor(event, "kicker", "", b)).toBe(event?.words.kicker);
    expect(wordFor(announce, "headline", "", null)).toBe(
      announce?.words.headline
    );
  });

  it("starts brand sheets on the logo and photo layouts on the photograph", () => {
    const v = { ...defaultsOf(brandLayoutsTool.params) };
    expect(brandLayoutsTool.brandImage?.(v, b)).toBe(b.logoUrl);
    expect(brandLayoutsTool.brandImage?.({ ...v, theme: "dark" }, b)).toBe(
      b.logoOnDark
    );
    expect(socialLayoutsTool.brandImage?.({ layout: "photo-full" }, b)).toBe(
      b.photoUrl
    );
    expect(socialLayoutsTool.brandImage?.({ layout: "quote" }, b)).toBeNull();
  });

  it("draws with the brand's words, in capitals as its type scale says", async () => {
    await fontReady("DM Sans", 800);
    const ctx = {
      brand: { ...b, headFont: "DM Sans" },
      height: 600,
      image: null,
      palette: DEFAULT_PALETTE,
      width: 600,
    };
    const v = { ...defaultsOf(socialLayoutsTool.params), layout: "announce" };
    const withBrand = socialLayoutsTool.render(v, ctx);
    expect(withBrand).not.toBe(
      socialLayoutsTool.render(v, { ...ctx, brand: null })
    );
    const headline = socialLayoutsTool.params.find((p) => p.key === "headline");
    expect(headline?.type === "text" ? headline.placeholder?.(v, b) : "").toBe(
      b.headline
    );
  });
});

describe("long headlines and part colors", () => {
  const LONG =
    "A much longer headline that keeps going well past what this slot was drawn for, to see what it does";
  const shapes = [
    { height: 1080, width: 1080 },
    { height: 1920, width: 1080 },
    { height: 396, width: 1584 },
    { height: 1080, width: 1920 },
  ];
  const tools = [socialLayoutsTool, brandLayoutsTool, guideLayoutsTool];
  const idsOf = (tool: typeof socialLayoutsTool) => {
    const p = tool.params.find((x) => x.key === "layout");
    return p?.type === "select" ? p.options.map((o) => o.value) : [];
  };

  it("keeps a long headline in every layout at every shape, smaller, never gone", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    for (const tool of tools) {
      for (const layout of idsOf(tool)) {
        for (const size of shapes) {
          const ctx = { ...size, image: null, palette: DEFAULT_PALETTE };
          const base = { ...defaultsOf(tool.params), layout };
          expect(
            tool.render({ ...base, headline: LONG }, ctx),
            `${layout} ${size.width}×${size.height}`
          ).not.toBe(tool.render({ ...base, headline: " " }, ctx));
        }
      }
    }
  });

  it("draws each part in its own color when one is picked, the theme's when not", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    const ctx = {
      height: 1080,
      image: null,
      palette: DEFAULT_PALETTE,
      width: 1080,
    };
    const v = {
      ...defaultsOf(socialLayoutsTool.params),
      bgColor: "#101010",
      bodyColor: "#202020",
      buttonColor: "#303030",
      buttonInkColor: "#404040",
      cta: "Shop the drop",
      decor: "frame",
      decorColor: "#505050",
      headColor: "#606060",
      kickerColor: "#707070",
      layout: "announce",
    };
    const svg = socialLayoutsTool.render(v, ctx);
    for (const color of [
      "#101010",
      "#202020",
      "#303030",
      "#404040",
      "#505050",
      "#606060",
      "#707070",
    ]) {
      expect(svg, color).toContain(color);
    }
    const auto = socialLayoutsTool.params.find((p) => p.key === "headColor");
    expect(
      auto?.type === "color" && auto.auto?.({ theme: "dark" }, DEFAULT_PALETTE)
    ).toBe(rolesFor(DEFAULT_PALETTE, "dark").ink);
  });
});
