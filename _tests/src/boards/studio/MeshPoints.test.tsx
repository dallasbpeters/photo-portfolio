import "../../../../src/index.css";
import "../../../../src/boards/studio/Studio.css";
import { act, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import {
  backdropFrame,
  backdropTool,
} from "../../../../src/boards/studio/generators/backdrop";
import { paintBackdrop } from "../../../../src/boards/studio/generators/backdropGl";
import { parseMeshPoints } from "../../../../src/boards/studio/generators/meshPoints";
import {
  MeshHandles,
  MeshPointsField,
} from "../../../../src/boards/studio/MeshPoints";
import type { StudioValues } from "../../../../src/boards/studio/types";

const COLORS = ["#ff4d00", "#1d3cff", "#f6e7c8", "#0b1b33"];
const SIZE = { h: 400, w: 400 };
let latest: StudioValues = {};

function Probe() {
  const [values, setValues] = useState<StudioValues>({
    grain: false,
    seed: 3,
    shape: "mesh",
  });
  latest = values;
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const picture = paintBackdrop(backdropFrame(values, COLORS), 400, 400);
    const g = canvas.current?.getContext("2d");
    if (picture && g) {
      g.drawImage(picture, 0, 0);
    }
  }, [values]);
  const change = (key: string, value: string) =>
    setValues((v) => ({ ...v, [key]: value }));
  return (
    <div style={{ display: "grid", gap: 16, width: 360 }}>
      <div
        data-testid="preview"
        style={{ height: 300, position: "relative", width: 300 }}
      >
        <canvas
          height={400}
          ref={canvas}
          style={{ display: "block", height: 300, width: 300 }}
          width={400}
        />
        <MeshHandles
          colors={COLORS}
          onChange={change}
          params={backdropTool.params}
          size={SIZE}
          values={values}
        />
      </div>
      <MeshPointsField colors={COLORS} onChange={change} values={values} />
    </div>
  );
}

const fire = (el: Element, type: string, x: number, y: number) =>
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
      clientX: x,
      clientY: y,
      pointerId: 1,
    })
  );

it("moves a point by dragging it, sizes it by its ring, and adds more", () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<Probe />));
  const handles = host.querySelectorAll(".mesh-handles__point");
  expect(handles).toHaveLength(COLORS.length);

  // Drag the first point to the top left corner of the picture.
  const box = host
    .querySelector("[data-testid=preview] canvas")
    ?.getBoundingClientRect() as DOMRect;
  const first = handles[0] as Element;
  const r = first.getBoundingClientRect();
  act(() => {
    fire(first, "pointerdown", r.x + r.width / 2, r.y + r.height / 2);
    fire(first, "pointermove", box.x + 30, box.y + 30);
    fire(first, "pointerup", box.x + 30, box.y + 30);
  });
  const moved = parseMeshPoints(latest.meshPoints)?.[0];
  expect(moved?.x).toBeCloseTo(0.1, 1);
  expect(moved?.y).toBeCloseTo(0.1, 1);

  // Drag its ring out: it reaches further.
  const ring = host.querySelector(".mesh-handles__ring") as Element;
  const was = moved?.reach ?? 1;
  act(() => {
    fire(ring, "pointerdown", box.x + 30, box.y + 30);
    fire(ring, "pointermove", box.x + 230, box.y + 30);
    fire(ring, "pointerup", box.x + 230, box.y + 30);
  });
  expect(parseMeshPoints(latest.meshPoints)?.[0]?.reach).toBeGreaterThan(was);

  // Add point, then a double-click on the picture adds one there.
  const add = [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Add point")
  );
  act(() => add?.click());
  act(() => {
    host.querySelector(".mesh-handles")?.dispatchEvent(
      new MouseEvent("dblclick", {
        bubbles: true,
        clientX: box.x + 270,
        clientY: box.y + 270,
      })
    );
  });
  const points = parseMeshPoints(latest.meshPoints) ?? [];
  expect(points).toHaveLength(COLORS.length + 2);
  expect(points.at(-1)?.x).toBeCloseTo(0.9, 1);
  expect(host.querySelectorAll(".mesh-handles__point")).toHaveLength(
    COLORS.length + 2
  );
  act(() => root.unmount());
  host.remove();
});
