import "../../../../src/index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import { ExportMenu } from "../../../../src/boards/creative/ExportMenu";
import type { BoardItem } from "../../../../src/types";

/**
 * The video's Size draws its options outside the export menu; picking 4K
 * there closed the menu and the choice went with it.
 */

// Unmount before the page is cleared: the menu's popups live in portals on
// the body, and clearing the body under a mounted root left React removing
// nodes that were already gone ("removeChild … not a child of this node"),
// which Vitest counts as an unhandled error and fails the run on.
const roots: Root[] = [];
const mount = (host: HTMLElement) => {
  const root = createRoot(host);
  roots.push(root);
  return root;
};
afterEach(async () => {
  await act(() => {
    for (const root of roots.splice(0)) {
      root.unmount();
    }
  });
  document.body.replaceChildren();
});

it("keeps the menu open and the 4K size when 4K is picked", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const frame = {
    body: "Hero",
    height: 1080,
    id: "f",
    kind: "frame",
    width: 1920,
  } as BoardItem;
  await act(() =>
    mount(host).render(
      <ExportMenu
        frame={frame}
        items={[frame]}
        layers={[]}
        name="hero"
        textElementFor={() => null}
      />
    )
  );
  await page.getByRole("button", { name: "Export" }).click();
  await page.getByRole("combobox", { name: "Size" }).click();
  await page.getByRole("option", { name: "4K · 3840" }).click();
  await expect
    .element(page.getByRole("combobox", { name: "Size" }))
    .toHaveTextContent("4K · 3840");
  await page.getByRole("combobox", { name: "Length" }).click();
  await page.getByRole("option", { name: "15 s" }).click();
  await expect
    .element(page.getByRole("combobox", { name: "Length" }))
    .toHaveTextContent("15 s");
  await expect
    .element(page.getByRole("combobox", { name: "Size" }))
    .toHaveTextContent("4K · 3840");
});

it("still closes on a press away from it", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const frame = {
    body: "Hero",
    height: 1080,
    id: "f",
    kind: "frame",
    width: 1920,
  } as BoardItem;
  await act(() =>
    mount(host).render(
      <ExportMenu
        frame={frame}
        items={[frame]}
        layers={[]}
        name="hero"
        textElementFor={() => null}
      />
    )
  );
  await page.getByRole("button", { name: "Export" }).click();
  await expect
    .element(page.getByRole("combobox", { name: "Size" }))
    .toBeInTheDocument();
  await act(() => {
    document.body.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true })
    );
  });
  await expect
    .element(page.getByRole("combobox", { name: "Size" }))
    .not.toBeInTheDocument();
});
