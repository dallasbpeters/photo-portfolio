import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { MAX_BOARD_ITEMS } from "../../../../../config/canvas";
import { googleFont } from "../../../../../src/boards/io/pptx/pptxItems";
import type {
  PptxShape,
  PptxText,
} from "../../../../../src/boards/io/pptx/pptxModel";
import { readPptx } from "../../../../../src/boards/io/pptx/readPptx";
import { deckSlides } from "../../../../../src/boards/present/deckSlides";
import { deckItems } from "../../../../../src/components/brandGuide/importDeck";

const NS =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const REL =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

const rels = (...all: [string, string, string][]) =>
  strToU8(
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${all
      .map(
        ([id, type, target]) =>
          `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"/>`
      )
      .join("")}</Relationships>`
  );

const xfrm = (x: number, y: number, w: number, h: number) =>
  `<a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm>`;

const ph = (type: string, spPr: string, body: string, idx = "") =>
  `<p:sp><p:nvSpPr><p:cNvPr id="2" name="x"/><p:cNvSpPr/><p:nvPr><p:ph type="${type}"${idx ? ` idx="${idx}"` : ""}/></p:nvPr></p:nvSpPr><p:spPr>${spPr}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>${body}</p:txBody></p:sp>`;

const drawn = (box: string, fill: string, geom = "rect") =>
  `<p:sp><p:nvSpPr><p:cNvPr id="3" name="y"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${box}<a:prstGeom prst="${geom}"><a:avLst/></a:prstGeom><a:solidFill>${fill}</a:solidFill></p:spPr></p:sp>`;

const THEME = `<a:theme ${NS}><a:themeElements><a:clrScheme name="t"><a:dk1><a:sysClr val="windowText" lastClr="101010"/></a:dk1><a:lt1><a:srgbClr val="FAF7F0"/></a:lt1><a:accent1><a:srgbClr val="CC4433"/></a:accent1></a:clrScheme><a:fontScheme name="f"><a:majorFont><a:latin typeface="Playfair Display"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme></a:themeElements></a:theme>`;

const MASTER = `<p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree>${drawn(xfrm(0, 0, 1_219_200, 685_800), '<a:schemeClr val="accent1"/>')}${ph("title", xfrm(1_219_200, 685_800, 6_096_000, 1_371_600), "<a:p><a:r><a:t>Click to edit</a:t></a:r></a:p>")}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr algn="ctr"><a:defRPr sz="4400" b="1"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr><a:buChar char="•"/><a:defRPr sz="2000"/></a:lvl1pPr></p:bodyStyle></p:txStyles></p:sldMaster>`;

const LAYOUT = `<p:sldLayout ${NS}><p:cSld name="Title and Content"><p:spTree>${ph("title", "", "<a:p><a:r><a:t>Click to edit Master title style</a:t></a:r></a:p>")}${ph("body", xfrm(1_219_200, 2_743_200, 6_096_000, 2_743_200), "<a:p><a:r><a:t>Click to edit</a:t></a:r></a:p>", "1")}${ph("pic", xfrm(0, 0, 100, 100), "<a:p><a:r><a:t>Click icon to add picture</a:t></a:r></a:p>", "2")}</p:spTree></p:cSld></p:sldLayout>`;

const SLIDE = `<p:sld ${NS}><p:cSld><p:spTree>${ph("title", "", "<a:p><a:r><a:t>Good chairs</a:t></a:r></a:p>")}${ph("body", "", '<a:p><a:r><a:t>Made </a:t></a:r><a:r><a:rPr b="1"/><a:t>slowly</a:t></a:r></a:p><a:p><a:pPr><a:buNone/></a:pPr><a:r><a:t>By hand</a:t></a:r></a:p>', "1")}<p:pic><p:nvPicPr><p:cNvPr id="9" name="p"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/></p:blipFill><p:spPr>${xfrm(0, 0, 1_219_200, 1_219_200)}</p:spPr></p:pic><p:grpSp><p:nvGrpSpPr><p:cNvPr id="5" name="g"/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="6096000" y="0"/><a:ext cx="2000" cy="2000"/><a:chOff x="0" y="0"/><a:chExt cx="1000" cy="1000"/></a:xfrm></p:grpSpPr>${drawn(xfrm(500, 500, 100, 100), '<a:srgbClr val="00FF00"><a:alpha val="50000"/></a:srgbClr>', "ellipse")}</p:grpSp><p:graphicFrame/></p:spTree></p:cSld></p:sld>`;

const fileOf = (slides: boolean) =>
  zipSync({
    "_rels/.rels": rels(["rId1", "officeDocument", "ppt/presentation.xml"]),
    "ppt/_rels/presentation.xml.rels": rels(
      ["rId1", "slideMaster", "slideMasters/slideMaster1.xml"],
      ["rId2", "slide", "slides/slide1.xml"]
    ),
    "ppt/media/image1.png": new Uint8Array([1, 2, 3]),
    "ppt/presentation.xml": strToU8(
      `<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>${slides ? '<p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst>' : ""}<p:sldSz cx="12192000" cy="6858000"/></p:presentation>`
    ),
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels": rels([
      "rId1",
      "slideMaster",
      "../slideMasters/slideMaster1.xml",
    ]),
    "ppt/slideLayouts/slideLayout1.xml": strToU8(LAYOUT),
    "ppt/slideMasters/_rels/slideMaster1.xml.rels": rels(
      ["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"],
      ["rId2", "theme", "../theme/theme1.xml"]
    ),
    "ppt/slideMasters/slideMaster1.xml": strToU8(MASTER),
    "ppt/slides/_rels/slide1.xml.rels": rels(
      ["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"],
      ["rId2", "image", "../media/image1.png"]
    ),
    "ppt/slides/slide1.xml": strToU8(SLIDE),
    "ppt/theme/theme1.xml": strToU8(THEME),
  });

const texts = (elements: { kind: string }[]) =>
  elements.filter((el): el is PptxText => el.kind === "text");
const shapes = (elements: { kind: string }[]) =>
  elements.filter((el): el is PptxShape => el.kind === "shape");

const options = {
  fontOf: (name: string | null) => (name ? googleFont(name) : null),
  pictureUrl: (path: string) => `https://x.example/${path}`,
};

describe("readPptx", () => {
  it("reads a slide with what it takes from its layout, master and theme", () => {
    const deck = readPptx(fileOf(true));
    expect(deck.fromLayouts).toBe(false);
    expect(deck.skipped).toBe(1);
    const [slide] = deck.slides;
    expect(slide?.name).toBe("Good chairs");
    expect(slide?.background).toBe("#faf7f0");
    const [title, body] = texts(slide?.elements ?? []);
    expect(title).toMatchObject({
      align: "center",
      color: "#101010",
      font: "Playfair Display",
      role: "title",
      size: 44,
    });
    expect(title?.box.x).toBe(1_219_200 + 91_440);
    expect(body).toMatchObject({ font: "Calibri", size: 20 });
    expect(body?.paragraphs.map((p) => p.bullet)).toEqual([true, false]);
    const [bar, dot] = shapes(slide?.elements ?? []);
    expect(bar).toMatchObject({ fill: "#cc4433", tool: "rect" });
    expect(dot).toMatchObject({
      box: { height: 200, width: 200, x: 6_097_000, y: 1000 },
      fill: "#00ff0080",
      tool: "ellipse",
    });
  });

  it("gives a template with no slides one slide for each layout", () => {
    const deck = readPptx(fileOf(false));
    expect(deck.fromLayouts).toBe(true);
    expect(deck.slides.map((slide) => slide.name)).toEqual([
      "Title and Content",
    ]);
    const words = texts(deck.slides[0]?.elements ?? []).map((text) =>
      text.paragraphs[0]?.runs.map((run) => run.text).join("")
    );
    expect(words).toEqual(["Title", "Text"]);
  });

  it("says so when the file is something else", () => {
    expect(() => readPptx(strToU8("hello"))).toThrow("isn't a PowerPoint");
    expect(() => readPptx(zipSync({ "a.txt": strToU8("a") }))).toThrow(
      "isn't a PowerPoint"
    );
  });
});

describe("slideItems", () => {
  it("makes a frame whose layers are the slide's parts, its words open", () => {
    const { items, made } = deckItems(readPptx(fileOf(true)), options);
    expect(made).toBe(1);
    const [slide] = deckSlides(items);
    expect(slide?.kind === "frame" && slide.layers).toHaveLength(6);
    expect(items[0]).toMatchObject({
      height: 1080,
      kind: "frame",
      width: 1920,
    });
    const [title, body] = items.filter((item) => item.kind === "text");
    expect(title?.config).toMatchObject({
      visitorEdit: true,
      visitorLabel: "Title",
    });
    expect(title).toMatchObject({ fontSize: 88 });
    expect(title?.textStyle).toMatchObject({
      family: "g:Playfair Display",
      weight: 700,
    });
    expect(body?.body).toBe("• Made **slowly**\nBy hand");
  });

  it("stops at a whole slide when the board is full", () => {
    const deck = readPptx(fileOf(true));
    const [one] = deck.slides;
    const { items, made } = deckItems(
      { ...deck, slides: one ? new Array(100).fill(one) : [] },
      options
    );
    expect(items.length).toBeLessThan(MAX_BOARD_ITEMS);
    expect(items.length).toBe(made * 7);
  });
});
