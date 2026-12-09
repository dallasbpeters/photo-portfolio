import paper from "paper";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import { embedTextFonts } from "../../../../src/boards/svgEditor/svgFonts";
import {
  imagesToLinks,
  packImages,
} from "../../../../src/boards/svgEditor/svgImages";
import {
  groupsToMasks,
  masksToGroups,
} from "../../../../src/boards/svgEditor/svgMasks";
import {
  createDragSteps,
  selectedSegments,
  selectPointsIn,
} from "../../../../src/boards/svgEditor/tools";

/**
 * The SVG editor's document, in a real canvas: what loads, what the
 * commands make of it, and what is written back.
 */

const TWO_SQUARES = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <rect x="10" y="10" width="40" height="40" fill="#ff0000"/>
  <rect x="30" y="30" width="40" height="40" fill="#0000ff"/>
</svg>`;

const MASKED = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <defs><mask id="m"><rect x="0" y="0" width="50" height="100" fill="#fff"/></mask></defs>
  <rect x="0" y="0" width="100" height="100" fill="#00ff00" mask="url(#m)"/>
</svg>`;

const PACKED_FONT = /data:font\/woff2?;base64,/;

let canvas: HTMLCanvasElement | null = null;
let engine: SvgEditorEngine | null = null;

const open = (svg: string) => {
  canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  document.body.append(canvas);
  engine = new SvgEditorEngine(canvas, svg);
  return engine;
};

const parse = (svg: string) =>
  new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;

afterEach(() => {
  engine?.destroy();
  canvas?.remove();
  engine = null;
  canvas = null;
});

describe("SvgEditorEngine", () => {
  it("writes the file back in its own frame and size", () => {
    const root = parse(open(TWO_SQUARES).toSvg());
    expect(root.getAttribute("viewBox")).toBe("0 0 100 100");
    expect(root.getAttribute("width")).toBe("100");
    expect(root.querySelectorAll("path, rect")).toHaveLength(2);
  });

  it("unites two shapes into one path", () => {
    const e = open(TWO_SQUARES);
    e.selectAll();
    expect(e.selectedTop).toHaveLength(2);
    expect(e.combine("unite")).toBe(true);
    expect(e.selectedTop).toHaveLength(1);
    expect(parse(e.toSvg()).querySelectorAll("path, rect")).toHaveLength(1);
  });

  it("subtract takes the top shape away from the bottom one", () => {
    const e = open(TWO_SQUARES);
    e.selectAll();
    e.combine("subtract");
    const [shape] = e.selectedTop;
    // The red square, less the blue square's corner.
    expect(Math.round(shape.bounds.width)).toBe(40);
    expect(Math.round((shape as paper.Path).area)).toBe(1600 - 400);
  });

  it("divide leaves separate pieces", () => {
    const e = open(TWO_SQUARES);
    e.selectAll();
    e.combine("divide");
    expect(e.selectedTop.length).toBe(3);
  });

  it("clips with the top shape and releases back to the shapes", async () => {
    const e = open(TWO_SQUARES);
    e.selectAll();
    expect(await e.clip()).toBeNull();
    expect(parse(e.toSvg()).querySelector("clipPath")).not.toBeNull();
    expect(e.release()).toBe(true);
    expect(e.selectedTop).toHaveLength(2);
  });

  it("keeps an opacity mask through editing", () => {
    const out = parse(open(MASKED).toSvg());
    const mask = out.querySelector("mask");
    expect(mask).not.toBeNull();
    const masked = out.querySelector("[mask]");
    expect(masked?.getAttribute("mask")).toBe(`url(#${mask?.id})`);
    // Shown faded while editing, written at its real opacity.
    expect(mask?.querySelector("[opacity]")).toBeNull();
  });

  it("makes a mask from a selection, then undoes it", () => {
    const e = open(TWO_SQUARES);
    e.selectAll();
    expect(e.mask()).toBe(true);
    expect(parse(e.toSvg()).querySelector("mask")).not.toBeNull();
    e.undo();
    expect(parse(e.toSvg()).querySelector("mask")).toBeNull();
    e.redo();
    expect(parse(e.toSvg()).querySelector("mask")).not.toBeNull();
  });

  it("changes the fill of the selected shape only", () => {
    const e = open(TWO_SQUARES);
    const [, blue] = e.root.children;
    e.select(blue);
    e.setPaint({ fill: "#00ff00" });
    const fills = [...parse(e.toSvg()).querySelectorAll("path, rect")].map(
      (el) => el.getAttribute("fill")
    );
    expect(fills).toEqual(["#ff0000", "#00ff00"]);
  });
});

describe("SvgEditorEngine, the file's shape", () => {
  it("loads a file whose size disagrees with its viewBox without stretching", () => {
    const e =
      open(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 200 100">
  <rect x="0" y="0" width="200" height="100" fill="#ff0000"/>
</svg>`);
    const [rect] = e.root.children;
    expect(Math.round(rect.bounds.width)).toBe(200);
    expect(Math.round(rect.bounds.height)).toBe(100);
    const out = parse(e.toSvg());
    expect(out.getAttribute("width")).toBe("100");
    expect(out.getAttribute("viewBox")).toBe("0 0 200 100");
  });

  it("works inside a group after entering it, and backs out", () => {
    const e =
      open(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <g id="pair"><rect x="0" y="0" width="10" height="10"/><rect x="20" y="0" width="10" height="10"/></g>
</svg>`);
    const [group] = e.root.children;
    expect(e.enter(group)).toBe(true);
    e.selectAll();
    expect(e.selectedTop).toHaveLength(2);
    e.exitTo(0);
    e.selectAll();
    expect(e.selectedTop).toHaveLength(1);
  });
});

describe("wrapped files", () => {
  it("opens a drawing wrapped in plain groups with each shape selectable", () => {
    const e =
      open(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <g fill="none" stroke-width="none"><g><rect x="0" y="0" width="10" height="10" fill="#000"/><rect x="20" y="0" width="10" height="10" fill="#000"/></g></g>
</svg>`);
    expect(e.root.children).toHaveLength(2);
    const [a, b] = e.root.children;
    e.select(a);
    e.select(b, true);
    expect(e.selectedTop).toHaveLength(2);
  });

  it("keeps a group made with Group when the file is reopened", () => {
    const first = open(TWO_SQUARES);
    first.selectAll();
    first.group();
    const saved = first.toSvg();
    first.destroy();
    canvas?.remove();
    const e = open(saved);
    expect(e.root.children).toHaveLength(1);
  });
});

describe("points and text", () => {
  it("selects the points inside a box, across paths", () => {
    const e = open(TWO_SQUARES);
    // Red is 10–50, blue 30–70: this box holds red's corner at (50, 50)
    // and blue's at (30, 30), and no other point.
    selectPointsIn(e.root, new paper.Rectangle(25, 25, 30, 30));
    const picked = selectedSegments(e.scope.project)
      .map((s) => `${Math.round(s.point.x)},${Math.round(s.point.y)}`)
      .sort();
    expect(picked).toEqual(["30,30", "50,50"]);
  });

  it("keeps the picker's font ref on text, for Convert to outlines", () => {
    const e = open(
      `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><text x="10" y="50" font-size="20">Hi</text></svg>`
    );
    const [text] = e.root.children;
    e.select(text);
    e.setTextFont("g:Plus Jakarta Sans");
    expect((text as paper.PointText).fontFamily).toBe("Plus Jakarta Sans");
    expect(text.data.fontRef).toBe("g:Plus Jakarta Sans");
    e.undo();
    expect(e.root.children[0].data.fontRef).toBeUndefined();
  });
});

describe("fonts through save and reopen", () => {
  const TEXT = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100"><text x="10" y="60" font-size="40">Hi</text></svg>`;

  it("keeps the chosen font when the file is reopened", () => {
    const e = open(TEXT);
    e.select(e.root.children[0]);
    e.setTextFont("Archivo");
    const saved = e.toSvg();
    expect(saved).toContain('data-font-ref="Archivo"');
    e.destroy();
    const again = open(saved);
    const [text] = again.scope.project.getItems({
      class: paper.PointText,
    }) as paper.PointText[];
    expect(text.data.fontRef).toBe("Archivo");
    expect(text.fontFamily).toBe("Archivo");
  });

  it("loads the face at its new weight, so bold draws in the font", async () => {
    const load = vi.spyOn(document.fonts, "load");
    const e = open(TEXT);
    e.select(e.root.children[0]);
    e.setTextFont("Archivo");
    e.setTextStyle({ fontWeight: "bold" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(load).toHaveBeenCalledWith('bold 32px "Archivo"', "Hi");
    load.mockRestore();
  });

  it("packs the font into the file, so a picture of it draws the face", async () => {
    const e = open(TEXT);
    e.select(e.root.children[0]);
    e.setTextFont("Archivo");
    const packed = await embedTextFonts(e.toSvg());
    expect(packed).toContain("@font-face");
    expect(packed).toContain('font-family:"Archivo"');
    expect(packed).toMatch(PACKED_FONT);
    // Packing twice replaces the fonts rather than adding a second copy.
    const twice = await embedTextFonts(packed);
    expect(twice.match(/@font-face/g)).toHaveLength(1);
  });
});

describe("Shift holds a drag straight", () => {
  const drag = (x: number, y: number, shift: boolean) =>
    ({
      downPoint: new paper.Point(0, 0),
      modifiers: { shift },
      point: new paper.Point(x, y),
    }) as unknown as paper.ToolEvent;

  it("locks to across, up and down, or 45°, and frees it without Shift", () => {
    const steps = createDragSteps();
    // Mostly across: held level.
    const moved = steps.step(drag(100, 12, true));
    expect([Math.round(moved.x), Math.round(moved.y)]).toEqual([100, 0]);
    // Swung near the diagonal: held at 45°, from where the drag started.
    const at45 = moved.add(steps.step(drag(90, 80, true)));
    expect(Math.round(at45.x)).toBe(Math.round(at45.y));
    // Shift let go: back under the pointer.
    const free = at45.add(steps.step(drag(90, 80, false)));
    expect([Math.round(free.x), Math.round(free.y)]).toEqual([90, 80]);
  });
});

describe("artboard, align and images", () => {
  it("changes the viewBox, keeps the size in proportion, and undoes", () => {
    const e = open(TWO_SQUARES);
    e.setFrame({ width: 200 });
    let out = parse(e.toSvg());
    expect(out.getAttribute("viewBox")).toBe("0 0 200 100");
    expect(out.getAttribute("width")).toBe("200");
    e.undo();
    out = parse(e.toSvg());
    expect(out.getAttribute("viewBox")).toBe("0 0 100 100");
    expect(out.getAttribute("width")).toBe("100");
  });

  it("fits the artboard round the drawing", () => {
    const e = open(TWO_SQUARES);
    e.fitFrameToDrawing();
    expect(parse(e.toSvg()).getAttribute("viewBox")).toBe("10 10 60 60");
  });

  it("aligns two shapes on their left edges, and one to the artboard", () => {
    const e = open(TWO_SQUARES);
    e.selectAll();
    e.align("left");
    const [red, blue] = e.root.children;
    expect(Math.round(red.bounds.left)).toBe(10);
    expect(Math.round(blue.bounds.left)).toBe(10);
    e.select(blue);
    e.align("bottom");
    expect(Math.round(blue.bounds.bottom)).toBe(100);
  });

  it("cuts an image to a word: text on top, then Clip", async () => {
    const url = new URL("/mockups/book-front/uv.png", location.origin).href;
    const e = open(TWO_SQUARES);
    await e.placeImage(url);
    e.select(e.root.lastChild);
    const word = new paper.PointText({
      content: "Hi",
      fontFamily: "Archivo",
      fontSize: 40,
      point: [20, 70],
    });
    word.data.fontRef = "Archivo";
    e.root.addChild(word);
    e.select(word, true);
    expect(await e.clip()).toBeNull();
    const out = parse(e.toSvg());
    expect(out.querySelector("clipPath path")).not.toBeNull();
    expect(out.querySelector("text")).toBeNull();
    expect(out.querySelector("[clip-path] image, image")).not.toBeNull();
  });

  it("places a linked image, packs it on save, and links it again on open", async () => {
    const url = new URL("/mockups/book-front/uv.png", location.origin).href;
    const e = open(TWO_SQUARES);
    expect(await e.placeImage(url)).toBe(true);
    const linked = e.toSvg();
    expect(linked).toContain(`href="${url}"`);
    const packed = await packImages(linked);
    const image = parse(packed).querySelector("image");
    expect(image?.getAttribute("href")?.startsWith("data:")).toBe(true);
    expect(image?.getAttribute("data-href")).toBe(url);
    expect(
      parse(imagesToLinks(packed)).querySelector("image")?.getAttribute("href")
    ).toBe(url);
  });
});

describe("svgMasks", () => {
  it("round-trips a mask through named groups", () => {
    const grouped = masksToGroups(MASKED);
    expect(grouped).not.toContain("<mask");
    expect(grouped).toContain("svgedit-mask-src-1");
    const back = parse(groupsToMasks(grouped));
    expect(back.querySelector("mask rect")).not.toBeNull();
    expect(back.querySelector("[mask]")?.getAttribute("fill")).toBe("#00ff00");
  });

  it("leaves an SVG without masks alone", () => {
    expect(
      parse(masksToGroups(TWO_SQUARES)).querySelectorAll("rect")
    ).toHaveLength(2);
  });
  it("keeps a drawing on its frame when its viewBox doesn't start at 0,0", () => {
    // A logo drawn above and left of the origin, as the kit's logos are.
    const offset = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="-9 -98 500 140">
  <rect x="-9" y="-98" width="500" height="140" fill="#00ab8c"/>
</svg>`;
    const first = open(offset);
    expect(first.frame.toString()).toBe(
      new paper.Rectangle(-9, -98, 500, 140).toString()
    );
    expect(first.documentRoot.bounds.topLeft.equals(first.frame.topLeft)).toBe(
      true
    );
    // Saved and opened again, twice: it stays where it was.
    let svg = first.toSvg();
    for (let round = 0; round < 2; round += 1) {
      engine?.destroy();
      canvas?.remove();
      const again = open(svg);
      expect(again.documentRoot.bounds.x).toBeCloseTo(-9);
      expect(again.documentRoot.bounds.y).toBeCloseTo(-98);
      expect(parse(svg).getAttribute("viewBox")).toBe("-9 -98 500 140");
      svg = again.toSvg();
    }
  });
});
