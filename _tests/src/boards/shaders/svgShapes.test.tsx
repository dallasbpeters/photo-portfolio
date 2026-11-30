import "../../../../src/index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ShaderView } from "../../../../src/boards/shaders/ShaderViewLive";
import { shaderMeta } from "../../../../src/boards/shaders/shaderConfig";
import {
  parseShape,
  resolveShapes,
  svgsOf,
  withShapes,
} from "../../../../src/boards/shaders/shapes";
import {
  canvasOf,
  SDF_SIZE,
  sdfFileOfSvg,
} from "../../../../src/boards/shaders/svgSdf";

const RECT =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="10" y="10" width="40" height="20"/></svg>';
const BLOB_URL = /^blob:/;
const svgUrl = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

const fieldOf = async (svg: string) => {
  const raw = new Uint16Array(await (await sdfFileOfSvg(svg)).arrayBuffer());
  return Array.from(raw, (n) => n / 32_767.5 - 1);
};

describe("svgSdf", () => {
  it("reads an SVG's canvas from its viewBox, or its size", () => {
    expect(canvasOf(RECT)).toEqual({ h: 100, w: 100, x: 0, y: 0 });
    expect(
      canvasOf(
        '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"/>'
      )
    ).toEqual({ h: 20, w: 40, x: 0, y: 0 });
    expect(canvasOf("<p>not svg</p>")).toBeNull();
  });

  // Where shaders.com's generator puts this rectangle (checked against its
  // file): the 100-unit canvas fills 460 of 512 cells from cell 26, so the
  // rectangle spans cells 72–256 across and 72–164 down, top row first.
  it("fits the SVG as shaders.com does: negative inside, cells ÷ 512", async () => {
    const field = await fieldOf(RECT);
    expect(field.length).toBe(SDF_SIZE * SDF_SIZE);
    const at = (x: number, y: number) => field[y * SDF_SIZE + x] ?? 1;
    expect(at(164, 118)).toBeLessThan(0);
    expect(at(164, 118)).toBeCloseTo(-46 / 512, 2);
    expect(at(164, 300)).toBeGreaterThan(0);
    expect(at(60, 118)).toBeGreaterThan(0);
    expect(at(80, 118)).toBeLessThan(0);
    expect(at(0, 0)).toBeCloseTo(Math.hypot(72, 72) / 512, 1);
  });

  it("refuses an SVG with nothing filled in", async () => {
    await expect(
      sdfFileOfSvg(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>'
      )
    ).rejects.toThrow("nothing filled in");
  });
});

describe("shapes", () => {
  const svg = svgUrl(RECT);
  const glass = {
    id: "g",
    name: "Glass",
    props: { shape: JSON.stringify({ svgUrl: svg, type: "svgExtrude3D" }) },
  };

  it("offers a shape control on the shape effects and hides its working props", () => {
    const props = shaderMeta("Glass")?.props ?? [];
    expect(props.find((p) => p.key === "shape")?.control).toBe("shape");
    expect(props.some((p) => p.key === "shapeSdfUrl")).toBe(false);
    expect(props.some((p) => p.key === "shapeType")).toBe(false);
  });

  it("reads saved shapes, as a string or an object", () => {
    expect(parseShape('{"type":"circleSDF","radius":0.3}')).toEqual({
      radius: 0.3,
      type: "circleSDF",
    });
    expect(parseShape({ type: "star" })?.type).toBe("star");
    expect(parseShape("not json")).toBeNull();
  });

  it("spells out each shape for the library, and the SVG's field once made", async () => {
    expect(svgsOf([glass])).toEqual([svg]);
    const [plain] = withShapes(
      [{ id: "c", name: "Chrome", props: { shape: { type: "starSDF" } } }],
      new Map()
    );
    expect(plain?.props.shapeType).toBe("starSDF");
    const [resolved] = await resolveShapes([glass]);
    expect(resolved?.props.shapeType).toBe("svgExtrude3D");
    expect(String(resolved?.props.shapeSdfUrl)).toMatch(BLOB_URL);
    const bytes = await (
      await fetch(String(resolved?.props.shapeSdfUrl))
    ).arrayBuffer();
    expect(bytes.byteLength).toBe(SDF_SIZE * SDF_SIZE * 2);
  });

  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
  });

  it("draws Glass in the shape of an SVG", async () => {
    host = document.createElement("div");
    host.style.cssText = "position:relative;width:200px;height:200px";
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root?.render(
        <ShaderView
          config={{
            layers: [
              {
                ...glass,
                children: [{ id: "p", name: "Plasma", props: {} }],
              },
            ],
          }}
        />
      )
    );
    await act(() => new Promise((r) => setTimeout(r, 800)));
    expect(host.textContent).not.toContain("Reading the shape");
    expect(host.querySelector("canvas")).not.toBeNull();
  });
});

describe("ShapeControl", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
  });

  it("takes an SVG's address and says once it is a shape", async () => {
    const { ShapeControl } = await import(
      "../../../../src/boards/shaders/ShapeControl"
    );
    const changes: string[] = [];
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const draw = (current: string) =>
      act(() =>
        root?.render(
          <ShapeControl
            current={current}
            label="Shape"
            onChange={(v) => changes.push(v)}
          />
        )
      );
    draw(JSON.stringify({ type: "svg" }));
    const field = host.querySelector<HTMLInputElement>(
      'input[aria-label="SVG address"]'
    );
    if (!field) {
      throw new Error("no address field");
    }
    const url = svgUrl(RECT);
    act(() => {
      const set = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value"
      )?.set;
      set?.call(field, url);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => {
      field.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Enter" })
      );
    });
    expect(parseShape(changes.at(-1))).toEqual({ svgUrl: url, type: "svg" });
    draw(changes.at(-1) ?? "");
    await act(() => new Promise((r) => setTimeout(r, 300)));
    expect(host.textContent).toContain("Shape made from this SVG");
  });

  it("offers the SVGs on the board, by name, beside the address", async () => {
    const { ShapeControl } = await import(
      "../../../../src/boards/shaders/ShapeControl"
    );
    const { BoardImagesContext } = await import(
      "../../../../src/boards/studio/imageShelf"
    );
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const board = [
      "https://b.test/portfolio/color-ramps-AbCdEfGhIjKlMnOpQrStUvWx.svg",
      "https://b.test/portfolio/photo.jpg",
    ];
    act(() =>
      root?.render(
        <BoardImagesContext.Provider value={board}>
          <ShapeControl
            current={JSON.stringify({ type: "svg" })}
            label="Shape"
            onChange={() => undefined}
          />
        </BoardImagesContext.Provider>
      )
    );
    const picker = host.querySelector('[aria-label="An SVG on the board"]');
    expect(picker).not.toBeNull();
    expect(host.textContent).toContain("Pick an SVG");
  });
});
