import { describe, expect, it } from "vitest";
import { compositionOnBoard } from "../../../../boards/studio/composition";
import { fontReady } from "../../../../boards/studio/generators/vectorType";
import { brandLayoutsTool } from "../../../../boards/studio/layouts/brandLayouts";
import { guideLayoutsTool } from "../../../../boards/studio/layouts/guideLayouts";
import { layoutFrame } from "../../../../boards/studio/layouts/layoutFrame";
import { layoutFontsReady } from "../../../../boards/studio/layouts/layoutTool";
import { socialLayoutsTool } from "../../../../boards/studio/layouts/socialLayouts";
import { DEFAULT_PALETTE, defaultsOf } from "../../../../boards/studio/tools";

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

  it("links a picture of the brand's chosen logo, so it follows the choice", async () => {
    const values = {
      ...defaultsOf(socialLayoutsTool.params),
      layout: "photo-full",
    };
    const ctx = {
      height: 1080,
      image: null,
      palette: DEFAULT_PALETTE,
      width: 1080,
    };
    const mark = "https://blob.test/mark.svg";
    const c = await layoutFrame({
      ctx,
      logoKit: {
        id: "k1",
        logos: [
          {
            chosenFor: "light",
            clearSpace: 0.5,
            label: "Mark",
            minWidth: 96,
            rules: "",
            url: mark,
          },
        ],
      },
      pictureUrl: mark,
      title: "t",
      tool: socialLayoutsTool,
      upload,
      values,
    });
    const logo = c.items.find((i) => i.imageUrl === mark);
    expect(logo?.config).toMatchObject({
      kitLogo: { ground: "light", kitId: "k1" },
    });
    const others = c.items.filter((i) => i.imageUrl && i.imageUrl !== mark);
    for (const item of others) {
      expect(item.config?.kitLogo).toBeUndefined();
    }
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
        values: {
          ...defaultsOf(socialLayoutsTool.params),
          cta: "Shop the drop",
          layout,
        },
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

describe("guideline pages as auto layouts", () => {
  it("holds a page's words in a stack that lays out on the board", async () => {
    const { layoutStacks, stackOf } = await import(
      "../../../../config/stackLayout"
    );
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    const c = await layoutFrame({
      ctx: { height: 900, image: null, palette: DEFAULT_PALETTE, width: 1600 },
      pictureUrl: null,
      title: "Story",
      tool: guideLayoutsTool,
      upload,
      values: {
        ...defaultsOf(guideLayoutsTool.params),
        layout: "guide-split-left",
      },
    });
    const box = c.items.find((i) => stackOf(i));
    const stack = box ? stackOf(box) : null;
    expect(stack?.direction).toBe("vertical");
    const kids = c.items.filter((i) => stack?.children.includes(i.id));
    expect(kids.length).toBeGreaterThanOrEqual(3);
    expect(kids.every((k) => k.kind === "text")).toBe(true);
    // The box sits under what it holds.
    expect(Math.min(...kids.map((k) => k.z))).toBeGreaterThan(box?.z ?? 0);
    // On the board, with new ids, the stack still finds its children.
    const placed = compositionOnBoard(c, { x: 0, y: 0 }, []);
    const placedBox = placed.find((i) => stackOf(i));
    const ids = stackOf(placedBox as never)?.children ?? [];
    expect(ids.every((id) => placed.some((i) => i.id === id))).toBe(true);
    const laid = layoutStacks(placed);
    const ys = ids.map((id) => laid.find((i) => i.id === id)?.y ?? 0);
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
  });
});
