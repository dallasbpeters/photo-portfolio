import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import "../../../../src/index.css";

vi.mock("../../../../src/boards/brand/ActiveBrand", () => ({
  useActiveBrand: () => null,
  useBrandSwatches: () => null,
}));

const { StudioPanel } = await import(
  "../../../../src/boards/studio/StudioPanel"
);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const shapeSelect = () =>
  page.getByRole("combobox", { exact: true, name: "Shape" });

it("edits each Shapes instance on its own, from its tab", async () => {
  await page.viewport(1200, 800);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <StudioPanel
        initialTool="shapes"
        onAdd={() => undefined}
        onClose={() => undefined}
      />
    )
  );
  await wait(300);
  await page.getByRole("button", { name: "Add an instance" }).click();
  await expect
    .element(page.getByRole("tab", { name: "2" }))
    .toHaveAttribute("aria-selected", "true");
  // Instance 2's shape set to a star…
  await shapeSelect().click();
  await page.getByRole("option", { exact: true, name: "Star" }).click();
  await expect.element(shapeSelect()).toHaveTextContent("Star");
  // …and instance 1 keeps its own.
  await page.getByRole("tab", { name: "1" }).click();
  await expect.element(shapeSelect()).toHaveTextContent("Square");
  await page.getByRole("tab", { name: "2" }).click();
  await expect.element(shapeSelect()).toHaveTextContent("Star");
  act(() => root.unmount());
  host.remove();
});
