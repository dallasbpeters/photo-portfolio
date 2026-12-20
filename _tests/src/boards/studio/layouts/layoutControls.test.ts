import { beforeAll, describe, expect, it } from "vitest";
import { fontReady } from "../../../../../src/boards/studio/generators/vectorType";
import { LOGO_SLOT } from "../../../../../src/boards/studio/layouts/layoutControls";
import { socialLayoutsTool } from "../../../../../src/boards/studio/layouts/socialLayouts";
import {
  type Op,
  recording,
} from "../../../../../src/boards/studio/layouts/tape";
import {
  DEFAULT_PALETTE,
  defaultsOf,
} from "../../../../../src/boards/studio/tools";
import type { StudioValues } from "../../../../../src/boards/studio/types";

const tool = socialLayoutsTool;
const SIZE = { height: 1080, width: 1080 };

const logo = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c as unknown as HTMLImageElement;
};

const opsOf = (
  values: StudioValues,
  logoPicture: HTMLImageElement | null = null
): Op[] =>
  recording(() =>
    tool.render(
      { ...defaultsOf(tool.params), ...values },
      {
        ...SIZE,
        image: null,
        logo: logoPicture,
        palette: DEFAULT_PALETTE,
      }
    )
  );

const textOf = (ops: Op[], words: string) =>
  ops.find(
    (op): op is Extract<Op, { kind: "text" }> =>
      op.kind === "text" && op.text.includes(words)
  );

const HEADLINE = "The autumn";

describe("the Layout section", () => {
  beforeAll(async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
  });

  it("is on every social layout, open, with its settings", () => {
    const keys = tool.params
      .filter((p) => "section" in p && p.section === "layout")
      .map((p) => p.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        "logoShow",
        "logoCorner",
        "logoSize",
        "textAlign",
        "textPos",
        "partGap",
        "textWidth",
        "padding",
        "photoSize",
        "gridCols",
        "picGap",
      ])
    );
    expect(tool.sections?.find((s) => s.id === "layout")?.open).toBe(true);
  });

  it("puts each face, its exact size and line height together, first", () => {
    const type = tool.params
      .filter((p) => "section" in p && p.section === "type")
      .map((p) => p.key);
    expect(type).toEqual([
      "headFont",
      "headWeight",
      "headCase",
      "headPx",
      "headLead",
      "headTrack",
      "bodyFont",
      "bodyWeight",
      "bodyPx",
      "bodyLead",
      "bodyTrack",
      "smallPx",
      "scale",
    ]);
    expect(tool.sections?.[0]?.id).toBe("type");
  });

  it("sets the headline and body at the exact size and line height asked", () => {
    const ops = opsOf({
      bodyLead: 1.6,
      bodyPx: 30,
      headLead: 0.9,
      headPx: 64,
      layout: "announce",
    });
    const head = textOf(ops, HEADLINE);
    const body = textOf(ops, "Twelve new prints");
    expect(head?.size).toBe(64);
    expect(head?.lead).toBe(0.9);
    expect(body?.size).toBe(30);
    expect(body?.lead).toBe(1.6);
  });

  it("keeps an exact headline size even where the layout would fit it smaller", () => {
    const head = textOf(opsOf({ headPx: 300, layout: "announce" }), HEADLINE);
    expect(head?.size).toBe(300);
  });

  it("leaves dates, numbers and buttons at the layout's own size", () => {
    const plain = textOf(opsOf({ layout: "event" }), "MAR");
    const sized = textOf(opsOf({ headPx: 200, layout: "event" }), "MAR");
    expect(plain?.size).toBeGreaterThan(0);
    expect(sized?.size).toBe(plain?.size);
  });

  it("centers the lines and narrows the column toward the middle", () => {
    const head = textOf(
      opsOf({ layout: "announce", textAlign: "center", textWidth: 50 }),
      HEADLINE
    );
    const plain = textOf(opsOf({ layout: "announce" }), HEADLINE);
    expect(head?.align).toBe("center");
    expect(head?.w).toBeCloseTo((plain?.w ?? 0) / 2, 0);
    expect((head?.x ?? 0) + (head?.w ?? 0) / 2).toBeCloseTo(
      (plain?.x ?? 0) + (plain?.w ?? 0) / 2,
      0
    );
  });

  it("moves the words to the foot of the post", () => {
    const top = textOf(opsOf({ layout: "announce" }), HEADLINE);
    const foot = textOf(
      opsOf({ layout: "announce", textPos: "bottom" }),
      HEADLINE
    );
    expect(foot?.y ?? 0).toBeGreaterThan((top?.y ?? 0) + 40);
  });

  it("adds space between the parts", () => {
    const gapOf = (ops: Op[]) => {
      const head = textOf(ops, HEADLINE);
      const body = textOf(ops, "Twelve new prints");
      return (body?.y ?? 0) - ((head?.y ?? 0) + (head?.h ?? 0));
    };
    const plain = gapOf(opsOf({ layout: "announce" }));
    const spaced = gapOf(opsOf({ layout: "announce", partGap: 5 }));
    expect(spaced - plain).toBeGreaterThan(40);
  });

  it("puts the logo in the corner asked for, at the size asked for", () => {
    const wide = logo(300, 100);
    const ops = opsOf(
      {
        layout: "announce",
        logoCorner: "bottom-left",
        logoShow: true,
        logoSize: 20,
      },
      wide
    );
    const mark = ops.find(
      (op): op is Extract<Op, { kind: "photo" }> =>
        op.kind === "photo" && op.slot === LOGO_SLOT
    );
    // Its longest side is a fifth of the short side.
    expect(mark?.w).toBeCloseTo(216, 0);
    expect(mark?.h).toBeCloseTo(72, 0);
    expect(mark?.x).toBeLessThan(200);
    expect((mark?.y ?? 0) + (mark?.h ?? 0)).toBeGreaterThan(900);
    // Off, there is no logo.
    const none = opsOf({ layout: "announce" }, wide).filter(
      (op) => op.kind === "photo" && op.slot === LOGO_SLOT
    );
    expect(none).toEqual([]);
  });

  it("sets the photo grid in the columns asked for", () => {
    const photos = opsOf({ gridCols: 1, layout: "photo-grid" }).filter(
      (op): op is Extract<Op, { kind: "photo" }> => op.kind === "photo"
    );
    expect(photos.length).toBeGreaterThan(1);
    expect(new Set(photos.map((p) => Math.round(p.x))).size).toBe(1);
  });
});
