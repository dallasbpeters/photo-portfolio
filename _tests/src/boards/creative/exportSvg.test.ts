import paper from "paper";
import { expect, it } from "vitest";
import { page } from "vitest/browser";
import { normalizeTextStyle } from "../../../../config/textStyle";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";
import "../../../../src/index.css";
import "../../../../src/boards/itemBodies.css";
import { frameSvg } from "../../../../src/boards/creative/exportSvg";

const MARK = `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#0b6b3a"/></svg>')}`;

const items = [
  {
    ...BLANK_ITEM,
    body: "Logo",
    config: { designed: true },
    height: 200,
    id: "f",
    kind: "frame",
    width: 400,
    x: 1000,
    y: 1000,
    z: 0,
  },
  {
    ...BLANK_ITEM,
    config: {
      fill: "#e0662b",
      radius: 0,
      stroke: "#00000000",
      strokeWidth: 0,
      tool: "rect",
    },
    height: 200,
    id: "bg",
    kind: "drawing",
    width: 400,
    x: 1000,
    y: 1000,
    z: 1,
  },
  {
    ...BLANK_ITEM,
    height: 160,
    id: "mark",
    imageUrl: MARK,
    kind: "reference",
    thumbUrl: MARK,
    width: 160,
    x: 1020,
    y: 1020,
    z: 2,
  },
  {
    ...BLANK_ITEM,
    body: "Via **skai**",
    fontSize: 48,
    height: 80,
    id: "t",
    kind: "text",
    textStyle: normalizeTextStyle({ color: "#111111" }),
    width: 200,
    x: 1190,
    y: 1060,
    z: 3,
  },
] as BoardItem[];

it("draws a frame as a vector SVG the SVG editor can open", async () => {
  const svg = await frameSvg(items[0] as BoardItem, items);
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  expect(doc.querySelector("parsererror")).toBeNull();
  expect(doc.documentElement.getAttribute("viewBox")).toBe("0 0 400 200");
  expect(doc.querySelector("title")?.textContent).toBe("Logo");
  // The shape is a shape, the mark is its own vectors, the words are text.
  expect(svg).toContain("#e0662b");
  expect(doc.querySelector("circle")?.getAttribute("fill")).toBe("#0b6b3a");
  expect(doc.querySelector("image")).toBeNull();
  const texts = [...doc.querySelectorAll("text")];
  expect(texts.map((t) => t.textContent).join("")).toContain("skai");
  expect(texts.some((t) => t.getAttribute("font-weight") === "700")).toBe(true);
  // Opens in the SVG editor's engine as paths and text, not a picture.
  const canvas = document.createElement("canvas");
  paper.setup(canvas);
  const imported = paper.project.importSVG(svg);
  expect(imported).toBeTruthy();
  expect(
    paper.project.getItems({ class: paper.PointText }).length
  ).toBeGreaterThan(0);
  expect(paper.project.getItems({ class: paper.Raster }).length).toBe(0);
  document.body.innerHTML = `<img style="width:400px;background:#ddd" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}">`;
  await (document.querySelector("img") as HTMLImageElement).decode();
  await page.screenshot({
    path: "/Users/dallas/Development/addison-photos/.zzshots/svg.png",
  });
});
