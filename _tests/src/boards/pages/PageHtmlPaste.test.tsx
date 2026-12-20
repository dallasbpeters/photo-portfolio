import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import { createConcept } from "../../../../config/conceptDefaults.js";
import { everyElement } from "../../../../config/conceptSlots.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import {
  clipboardHtml,
  htmlToLayers,
  LAYERS_MARK,
} from "../../../../src/boards/pages/htmlImport";
import {
  cleanup,
  host,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";
import type { BoardItem } from "../../../../src/types";

afterEach(async () => {
  if (host?.isConnected) {
    await cleanup();
  }
});

const empty: PageDesign = {
  boxes: {},
  concept: { ...createConcept(), elements: [] },
  height: 900,
  kitId: null,
  version: 1,
  width: 1200,
};

/** What the extension's Copy element puts on the clipboard, in short. */
const CARD = `<div data-board-copy="1" data-board-width="480"><div style="display:flex;flex-direction:column;gap:12px;padding:24px;background-color:rgb(16, 32, 48);border-radius:16px;width:480px;box-sizing:border-box">
  <h2 style="font-size:32px;font-weight:700;color:rgb(255, 255, 255);margin:0">Ship faster</h2>
  <p style="font-size:16px;color:rgb(200, 200, 200);margin:0">Everything you need, nothing you don't.</p>
  <div style="display:flex;flex-direction:row;gap:8px">
    <a href="https://example.com/start" style="display:inline-block;padding:10px 16px;background-color:rgb(59, 108, 255);color:rgb(255, 255, 255);border-radius:8px">Get started</a>
    <a href="https://example.com/docs" style="color:rgb(59, 108, 255)">Read the docs</a>
  </div>
  <script>window.bad = true</script>
</div></div>`;

it("makes a copied element into the page's own layers", async () => {
  const clip = await htmlToLayers(CARD, 1200);
  const root = clip?.layers[0];
  expect(root?.box.width).toBe(480);
  // A card, not a whole section of a page.
  expect(clip?.section).toBeNull();
  expect(root?.element.kind).toBe("group");
  expect(root?.element.background).toBe("#102030");
  expect(root?.element.radius).toBe(16);
  expect(root?.element.group?.layout).toBe("column");
  expect(root?.element.group?.gap).toBe(12);
  const all = everyElement([root?.element ?? ({} as never)]);
  const heading = all.find((el) => el.text === "Ship faster");
  expect(heading).toMatchObject({
    color: "#ffffff",
    fontSize: 32,
    fontWeight: 700,
    kind: "text",
  });
  const button = all.find((el) => el.text === "Get started");
  expect(button).toMatchObject({
    background: "#3b6cff",
    href: "https://example.com/start",
    kind: "button",
    radius: 8,
  });
  expect(all.find((el) => el.text === "Read the docs")?.kind).toBe("link");
  const row = all.find((el) => el.group?.layout === "row");
  expect(row?.group?.elements).toHaveLength(2);
  expect((window as { bad?: boolean }).bad).toBeUndefined();
});

it("reads HTML typed with a <style> as well", async () => {
  const code = `<style>.grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px}.tile{padding:16px;background:#eeeeee;border-radius:4px}</style>
<div class="grid"><div class="tile">One</div><div class="tile">Two</div><div class="tile">Three</div></div>`;
  const clip = await htmlToLayers(code, 900);
  const root = clip?.layers[0]?.element;
  expect(root?.group?.layout).toBe("grid");
  expect(root?.group?.columns).toBe(3);
  expect(root?.group?.elements.map((el) => el.text)).toEqual([
    "One",
    "Two",
    "Three",
  ]);
  expect(root?.group?.elements[0]?.background).toBe("#eeeeee");
});

it("tells HTML from the builder's own copy", () => {
  const data = new DataTransfer();
  data.setData("text/plain", LAYERS_MARK);
  expect(clipboardHtml(data)).toBeNull();
  const code = new DataTransfer();
  code.setData("text/plain", "<p>Hi</p>");
  expect(clipboardHtml(code)).toBe("<p>Hi</p>");
  const words = new DataTransfer();
  words.setData("text/plain", "just words");
  expect(clipboardHtml(words)).toBeNull();
});

it("pastes HTML into the page builder with ⌘V", async () => {
  await page.viewport(1440, 1000);
  await mount(empty);
  const builder = host.querySelector<HTMLElement>(".page-builder");
  const data = new DataTransfer();
  data.setData("text/html", CARD);
  await act(async () => {
    builder?.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      })
    );
    await new Promise((done) => setTimeout(done, 400));
  });
  const elements = latest?.concept.elements ?? [];
  expect(elements).toHaveLength(1);
  expect(elements[0]?.kind).toBe("group");
  expect(everyElement(elements).some((el) => el.text === "Ship faster")).toBe(
    true
  );
});

it("keeps oklch colors and a button set in a line", async () => {
  const html = `<div style="display:flex;flex-direction:column;gap:16px;padding:40px;background:oklch(0.3 0.1 260);width:600px"><h1 style="color:oklch(0.98 0 0);font-size:40px;margin:0">Hello</h1><div><a href="https://x.com" style="display:inline-block;background:#ff5500;color:white;padding:12px 20px;border-radius:999px">Go</a></div></div>`;
  const clip = await htmlToLayers(html, 1200);
  const all = everyElement([clip?.layers[0]?.element ?? ({} as never)]);
  expect(clip?.layers[0]?.element.background).not.toBe("transparent");
  expect(all.find((el) => el.text === "Hello")?.color).toBe("#f8f8f8");
  const go = all.find((el) => el.text === "Go");
  expect(go).toMatchObject({ background: "#ff5500", kind: "button" });
  // As wide as its words, not stretched across the column.
  expect(go?.layoutItem?.width?.mode).toBe("fit");
});

it("pastes HTML into the page frame selected on the board", async () => {
  const { pasteHtmlOnBoard } = await import(
    "../../../../src/boards/hooks/pasteHtmlOnBoard"
  );
  const frame = {
    body: "Home",
    config: { pageDesign: empty },
    height: 600,
    id: "f",
    kind: "frame",
    width: 800,
    x: 0,
    y: 0,
    z: 0,
  } as unknown as BoardItem;
  let saved: BoardItem[] = [];
  const live = {
    current: {
      items: [frame] as BoardItem[],
      onChange: (next: BoardItem[]) => {
        saved = next;
      },
      selection: new Set(["f"]),
    },
  };
  const data = new DataTransfer();
  data.setData("text/html", CARD);
  const event = new ClipboardEvent("paste", {
    cancelable: true,
    clipboardData: data,
  });
  expect(pasteHtmlOnBoard(event, live)).toBe(true);
  await new Promise((done) => setTimeout(done, 400));
  const elements =
    (saved[0]?.config?.pageDesign as PageDesign | undefined)?.concept
      .elements ?? [];
  expect(elements).toHaveLength(1);
  // Words alone, with nothing selected, stay the board's to handle.
  const words = new DataTransfer();
  words.setData("text/html", "<span>hi</span>");
  live.current.selection = new Set();
  expect(
    pasteHtmlOnBoard(
      new ClipboardEvent("paste", { clipboardData: words }),
      live
    )
  ).toBe(false);
});

/** A section as BYQ's Copy HTML gives it: a full-width band, content centred. */
const BAND = `<section style="background:#0b1020;padding:96px 24px"><div style="max-width:1000px;margin:0 auto;display:flex;flex-direction:column;gap:24px"><h2 style="color:#fff;font-size:48px;margin:0">Features</h2><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px"><div style="padding:24px;background:#1a2040">One</div><div style="padding:24px;background:#1a2040">Two</div><div style="padding:24px;background:#1a2040">Three</div></div></div></section>`;

it("makes a whole section of a web page into a page section", async () => {
  const clip = await htmlToLayers(BAND, 1200);
  const section = clip?.section;
  expect(section?.placement).toBe("section");
  expect(section?.fill?.colors).toEqual(["#0b1020"]);
  expect(section?.slot?.paddingTop).toBe(96);
  const all = everyElement(section?.slot?.elements ?? []);
  // The content column keeps its width as a most, centred: it narrows on a phone.
  const column = all.find((el) => el.layoutItem?.maxWidth === 1000);
  expect(column?.layoutItem?.width).toEqual({ mode: "relative", value: 100 });
  expect(section?.slot?.align).toBe("center");
  // The grid folds onto a phone's screen.
  const grid = all.find((el) => el.group?.layout === "grid");
  expect(grid?.group?.columnMin).toBeGreaterThan(200);
  expect(all.some((el) => el.text === "Features")).toBe(true);
});

it("pastes a whole section into the page builder as a new section", async () => {
  await page.viewport(1440, 1000);
  await mount(empty);
  const builder = host.querySelector<HTMLElement>(".page-builder");
  const data = new DataTransfer();
  data.setData("text/html", BAND);
  await act(async () => {
    builder?.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      })
    );
    await new Promise((done) => setTimeout(done, 400));
  });
  expect(latest?.sections).toHaveLength(1);
  expect(latest?.concept.elements).toHaveLength(0);
});

/** A Webflow export as BYQ's Copy HTML gives it: a <style>, classes, deep nesting. */
const DEEP = `<!DOCTYPE html><html><head><style>
.section{background:#16201c;padding:80px 0}
.container{max-width:1200px;margin:0 auto;padding:0 32px}
.halves{display:grid;grid-template-columns:1fr 1fr;gap:64px}
.menu{display:flex;flex-direction:column;gap:8px}
.tab{display:block;padding:12px 16px;border-radius:8px}
.tab.current{background:#3a443f}
.tile{display:flex;align-items:center;gap:12px}
.title{color:#fff;font-size:16px}
.placeholder{height:400px}
</style></head><body><section class="section"><div class="container"><div class="halves">
<div class="left"><div class="menu">
<a class="tab current" href="#"><div class="tile"><div class="title">Scalable Design</div></div></a>
<a class="tab" href="#"><div class="tile"><div class="title">Eco development</div></div></a>
</div></div>
<div class="placeholder"></div>
</div></div></section><script>window.bad=1</script></body></html>`;

it("pastes a Webflow export: wrappers out, nesting kept, a held column kept", async () => {
  const clip = await htmlToLayers(DEEP, 1200);
  const slot = clip?.section?.slot;
  // The content column, drawing nothing, is taken out: its padding kept.
  expect(slot?.layout).toBe("grid");
  expect(slot?.paddingLeft).toBe(32);
  // The empty column holding the grid's second half stays.
  expect(slot?.elements).toHaveLength(2);
  const all = everyElement(slot?.elements ?? []);
  const current = all.find((el) => el.background === "#3a443f");
  expect(current?.kind).toBe("group");
  expect(
    everyElement([current as never]).some((el) => el.text === "Scalable Design")
  ).toBe(true);
});

/** Tab panels stacked in one place, a caption laid over a picture, a slider. */
const LAYERED = `<section style="background:#111;padding:40px"><div style="display:grid;grid-template-columns:1fr 1fr;gap:40px">
<div style="position:relative;height:500px">
  <div style="position:absolute;inset:0;background:#333"><p style="position:absolute;left:20px;bottom:20px;margin:0;color:#fff">Caption one</p></div>
  <div style="position:absolute;inset:0;background:#333"><p style="margin:0;color:#fff">Caption two</p></div>
</div>
<div style="overflow:hidden;white-space:nowrap">
  <div style="display:inline-block;width:100%;height:200px;background:#555;white-space:normal"><p style="margin:0;color:#fff">Slide one</p></div><div style="display:inline-block;width:100%;height:200px;background:#666;white-space:normal"><p style="margin:0;color:#fff">Slide two</p></div>
</div>
</div></section>`;

it("pins what is laid over, keeps one of a stack, and sets slides in a row", async () => {
  const clip = await htmlToLayers(LAYERED, 1200);
  const all = everyElement(clip?.section?.slot?.elements ?? []);
  // Only one of the stacked panels: the section isn't two panels tall.
  expect(all.some((el) => el.text === "Caption two")).toBe(false);
  const panel = all.find((el) => el.background === "#333333");
  expect(panel?.layoutItem?.position).toBe("absolute");
  // The column the panels sat in keeps its height.
  const holder = all.find((el) =>
    el.group?.elements.some((e) => e.background === "#333333")
  );
  expect(holder?.layoutItem?.height).toEqual({ mode: "fixed", value: 500 });
  // The slides: side by side, each its slider's width, past its edge hidden.
  const slider = all.find((el) =>
    el.group?.elements.some((e) => e.background === "#555555")
  );
  expect(slider?.group?.layout).toBe("row");
  expect(slider?.group?.clip).toBe(true);
  expect(slider?.group?.elements[0]?.layoutItem?.width?.mode).toBe("fixed");
});
