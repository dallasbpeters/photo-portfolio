import "../../../index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { BoardItem } from "../../../types";

/** The frame designer's right-click: a picture layer goes into the brand. */

vi.mock("../../../hooks/useBrandKits", () => ({
  useBrandKits: () => ({
    kits: [
      {
        doc: { onBrand: [] },
        id: "kit",
        name: "Unruly Authors",
        resolvedDoc: { onBrand: [] },
      },
    ],
    refresh: vi.fn(),
  }),
}));

const { useLayerMenu } = await import("../../../boards/creative/LayerMenu");

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const picture = {
  id: "pic",
  imageUrl: "https://blob.test/robot.jpg",
  kind: "reference",
  result: null,
} as unknown as BoardItem;

const COPY_ROW = /^Copy\s*⌘C$/;
const ran: string[] = [];
const commands = ["copy", "delete", "front", "align-left"].map((id) => ({
  group: "Edit",
  id,
  keys: id === "copy" ? ["mod+c"] : undefined,
  label: id === "copy" ? "Copy" : `Run ${id}`,
  run: () => ran.push(id),
}));

function Harness() {
  const { menu } = useLayerMenu({
    commands,
    layers: [picture],
    onSelect: () => undefined,
    onShader: () => undefined,
    onStack: () => undefined,
    onUnstack: () => undefined,
    onVisitorText: () => undefined,
    selectedIds: ["pic"],
  });
  return (
    <div className="creative__stage">
      <div data-layer-id="pic" style={{ height: 120, width: 200 }}>
        picture
      </div>
      {menu}
    </div>
  );
}

it("offers to add a picture layer to the brand's images", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => root.render(<Harness />));
  const layer = host.querySelector('[data-layer-id="pic"]') as HTMLElement;
  const box = layer.getBoundingClientRect();
  await act(() => {
    layer.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: box.left + 10,
        clientY: box.top + 10,
      })
    );
  });
  await expect
    .element(page.getByRole("button", { name: "Add to Unruly Authors images" }))
    .toBeVisible();
  await act(() => root.unmount());
  host.remove();
});

it("runs the editor's commands, with their keys shown", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => root.render(<Harness />));
  const layer = host.querySelector('[data-layer-id="pic"]') as HTMLElement;
  const box = layer.getBoundingClientRect();
  const open = () =>
    act(() => {
      layer.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          clientX: box.left + 10,
          clientY: box.top + 10,
        })
      );
    });
  await open();
  const copy = page.getByRole("button", { name: COPY_ROW });
  await expect.element(copy).toBeVisible();
  await copy.click();
  await open();
  await page.getByRole("button", { name: "Run align-left" }).click();
  expect(ran).toEqual(["copy", "align-left"]);
  await act(() => root.unmount());
  host.remove();
});
