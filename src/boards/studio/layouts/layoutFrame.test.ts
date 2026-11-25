import { describe, expect, it } from "vitest";
import { compositionOnBoard } from "../composition";
import { fontReady } from "../generators/vectorType";
import { DEFAULT_PALETTE, defaultsOf } from "../tools";
import { brandLayoutsTool } from "./brandLayouts";
import { guideLayoutsTool } from "./guideLayouts";
import { layoutFrame } from "./layoutFrame";
import { layoutFontsReady } from "./layoutTool";
import { socialLayoutsTool } from "./socialLayouts";

const uploaded: string[] = [];
const upload = (file: File) => {
  uploaded.push(file.name);
  return Promise.resolve(`https://blob.test/${uploaded.length}.svg`);
};

const layoutsOf = (tool: typeof socialLayoutsTool) => {
  const p = tool.params.find((x) => x.key === "layout");
  return p?.type === "select" ? p.options.map((o) => o.value) : [];
};

describe("layouts as designed frames", () => {
  it("turns every layout into layers: its words as text, the picture, the ground", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    const jobs = [
      socialLayoutsTool,
      brandLayoutsTool,
      guideLayoutsTool,
    ].flatMap((tool) =>
      layoutsOf(tool).map(async (layout) => {
        const values = {
          ...defaultsOf(tool.params),
          headline: "Fresh words here",
          layout,
        };
        const ctx = {
          height: 1350,
          image: null,
          palette: DEFAULT_PALETTE,
          width: 1080,
        };
        const c = await layoutFrame({
          ctx,
          pictureUrl: "https://blob.test/photo.jpg",
          title: layout,
          tool,
          upload,
          values,
        });
        return { c, layout };
      })
    );
    for (const { c, layout } of await Promise.all(jobs)) {
      expect([c.width, c.height], layout).toEqual([1080, 1350]);
      const [ground] = c.items;
      expect(ground?.kind, layout).toBe("drawing");
      expect([ground?.width, ground?.height], layout).toEqual([1080, 1350]);
      const texts = c.items.filter((i) => i.kind === "text");
      expect(
        texts.some(
          (t) =>
            t.body?.includes("Fresh words") || t.body?.includes("FRESH WORDS")
        ),
        layout
      ).toBe(true);
      for (const t of texts) {
        expect(t.textStyle?.family, layout).toBe("g:DM Sans");
        expect(t.fontSize, layout).toBeGreaterThanOrEqual(8);
      }
      // Stacked in the order drawn.
      expect(c.items.map((i) => i.z)).toEqual(c.items.map((_, n) => n));
    }
  });

  it("puts the picture in as a picture layer, and SVG pieces as one uploaded layer", async () => {
    await fontReady("DM Sans", 800);
    uploaded.length = 0;
    const values = {
      ...defaultsOf(socialLayoutsTool.params),
      decor: "dots",
      layout: "photo-full",
    };
    const ctx = {
      height: 1080,
      image: null,
      palette: DEFAULT_PALETTE,
      width: 1080,
    };
    const c = await layoutFrame({
      ctx,
      pictureUrl: "https://blob.test/photo.jpg",
      title: "t",
      tool: socialLayoutsTool,
      upload,
      values,
    });
    const pictures = c.items.filter((i) => i.kind === "reference");
    expect(pictures.map((p) => p.imageUrl)).toContain(
      "https://blob.test/photo.jpg"
    );
    // The dot grid, and the photo's gradient: two separate runs of SVG.
    expect(uploaded.length).toBe(2);
    const onBoard = compositionOnBoard(c, { x: 100, y: 200 }, []);
    expect(onBoard[0]?.kind).toBe("frame");
    expect(onBoard[0]?.config).toEqual({ designed: true });
    expect(onBoard[1]?.x).toBe(100);
  });

  it("stacks parts as drawn (a button's label over it) and leaves out what was only measured", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    const ctx = {
      height: 1080,
      image: null,
      palette: DEFAULT_PALETTE,
      width: 1080,
    };
    const make = (layout: string) =>
      layoutFrame({
        ctx,
        pictureUrl: null,
        title: layout,
        tool: socialLayoutsTool,
        upload,
        values: { ...defaultsOf(socialLayoutsTool.params), layout },
      });
    const announce = await make("announce");
    const label = announce.items.findIndex((i) => i.body === "Shop the drop");
    const button = announce.items.findIndex(
      (i) => (i.config as { tool?: string } | null)?.tool === "rounded"
    );
    expect(label).toBeGreaterThan(button);
    expect(button).toBeGreaterThan(-1);
    // Full-bleed photo sets its headline twice, once only to measure it.
    const full = await make("photo-full");
    const heads = full.items.filter(
      (i) => i.body === "Where the light goes at dusk"
    );
    expect(heads.length).toBe(1);
  });

  it("waits for the brand's faces before it draws", async () => {
    await expect(
      layoutFontsReady(defaultsOf(socialLayoutsTool.params), null)
    ).resolves.toBeUndefined();
  });
});
