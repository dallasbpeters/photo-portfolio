import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { LayerBody } from "../../../../src/boards/creative/ArtboardLayers";
import {
  windowBarSvg,
  windowParts,
} from "../../../../src/boards/creative/browserWindow";
import { layersOf } from "../../../../src/boards/creative/creativeModel";
import { layersSvg } from "../../../../src/boards/creative/exportSvg";
import type { BoardItem } from "../../../../src/types";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SHOT = "https://example.com/shot.png";
const FULL_WIDTH_PAGE = /<image[^>]*width="1280" height="2400"/;

const frame = {
  body: null,
  config: null,
  fontSize: null,
  height: 1000,
  id: "f",
  kind: "frame",
  width: 1600,
  x: 0,
  y: 0,
  z: 0,
} as BoardItem;

const node = {
  body: null,
  config: {
    captureHeight: 2400,
    captureUrl: SHOT,
    captureWidth: 1280,
    pageUrl: "https://www.example.com/trials",
  },
  fontSize: null,
  height: 800,
  id: "browser",
  kind: "op",
  nodeType: "browser",
  width: 1280,
  x: 100,
  y: 100,
  z: 2,
} as unknown as BoardItem;

it("measures a window bar in proportion, with the page's address", () => {
  const p = windowParts(node, 1280);
  expect(p.bar).toBeGreaterThan(30);
  expect(p.bar).toBeLessThan(60);
  expect(p.lights).toHaveLength(3);
  expect(p.text.value).toBe("example.com");
  expect(windowBarSvg(p, 1280)).toContain("example.com");
});

it("draws a dark window unless set to light", () => {
  expect(windowParts(node, 1280).colors.bar).toBe("#2a2a2c");
  const light = {
    ...node,
    config: { ...(node.config ?? {}), windowTheme: "light" },
  };
  expect(windowParts(light, 1280).colors.bar).toBe("#ececec");
  expect(windowBarSvg(windowParts(light, 1280), 1280)).toContain("#ececec");
});

it("draws the browser window on the artboard: the bar, then the page", () => {
  const [layer] = layersOf(frame, [frame, node]);
  const host = document.createElement("div");
  document.body.append(host);
  act(() =>
    createRoot(host).render(
      layer ? (
        <LayerBody
          editing={false}
          item={layer}
          onDone={() => undefined}
          onTextChange={() => undefined}
          textRef={() => undefined}
        />
      ) : null
    )
  );
  expect(host.querySelector(".creative__window-bar")).not.toBeNull();
  expect(host.querySelectorAll(".creative__window-bar circle")).toHaveLength(3);
  expect(host.textContent).toContain("example.com");
  expect(host.querySelector("img")?.getAttribute("src")).toBe(SHOT);
});

it("writes the window into the frame's SVG", async () => {
  const svg = await layersSvg(frame, layersOf(frame, [frame, node]));
  expect(svg).toContain("example.com");
  expect(svg.match(/<circle/g)?.length).toBe(3);
  // The page at the full width (1280 wide, 2400 tall at 1280): never cut
  // at its sides, only at its foot.
  expect(svg).toMatch(FULL_WIDTH_PAGE);
});
