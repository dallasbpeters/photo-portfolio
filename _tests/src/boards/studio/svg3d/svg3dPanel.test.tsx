import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import "../../../../../src/index.css";

vi.mock("../../../../../src/boards/brand/ActiveBrand", () => ({
  useActiveBrand: () => null,
  useBrandSwatches: () => null,
}));

const { StudioPanel } = await import(
  "../../../../../src/boards/studio/StudioPanel"
);

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const open = async () => {
  await page.viewport(1200, 800);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <StudioPanel
        initialTool="svg-3d"
        onAdd={() => undefined}
        onClose={() => undefined}
      />
    )
  );
  await wait(300);
  const panel = document.querySelector<HTMLElement>(".studio");
  const main = document.querySelector<HTMLElement>(".studio__main");
  if (!(panel && main)) {
    throw new Error("no Studio panel");
  }
  return { main, panel };
};

it("keeps the panel where it is when a choice is picked", async () => {
  // The panel clips and cannot be scrolled by hand. A hidden radio placed
  // outside the scrolling settings (the Background choices, below the
  // fold) took focus, the browser scrolled the panel itself to show it, and
  // the header and preview were gone for good.
  const { main, panel } = await open();
  for (const section of document.querySelectorAll("details")) {
    section.open = true;
  }
  await wait(50);
  const choices = [...document.querySelectorAll<HTMLElement>(".svg3d__size")];
  expect(choices.length).toBeGreaterThan(3);
  const moved: string[] = [];
  for (const where of [0, main.scrollHeight]) {
    for (const label of choices) {
      main.scrollTop = where;
      act(() => {
        label.querySelector("input")?.focus();
        label.click();
      });
      if (panel.scrollTop !== 0) {
        moved.push(`${label.textContent} moved the panel ${panel.scrollTop}px`);
        panel.scrollTop = 0;
      }
    }
  }
  expect(moved).toEqual([]);
});

it("draws the preview in the shape of the picture it will add", async () => {
  await open();
  const shape = () => {
    const frame = document.querySelector<HTMLElement>(".svg3d__frame");
    const r = frame?.getBoundingClientRect();
    return r ? r.width / r.height : 0;
  };
  expect(shape()).toBeCloseTo(1, 1);
  const wide = [...document.querySelectorAll<HTMLElement>(".svg3d__size")].find(
    (l) => l.textContent?.startsWith("Wide")
  );
  act(() => wide?.click());
  await wait(50);
  expect(shape()).toBeCloseTo(2560 / 1440, 1);
});
