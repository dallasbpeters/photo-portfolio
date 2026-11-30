import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import "../../../../../src/index.css";
import type { StudioRecipe } from "../../../../../src/boards/studio/types";

vi.mock("../../../../../src/boards/brand/ActiveBrand", () => ({
  useActiveBrand: () => null,
  useBrandSwatches: () => null,
}));

const { StudioPanel } = await import(
  "../../../../../src/boards/studio/StudioPanel"
);
const { openStudio, onOpenStudio } = await import(
  "../../../../../src/boards/studio/studioEvents"
);

/** A GPU canvas is slow while the rest of the suite runs beside it. */
const GPU_TIMEOUT = 60_000;

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const swatch = (): string => {
  const canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 400;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(0, 0, 200, 400);
  }
  return canvas.toDataURL("image/png");
};

const open = async (
  onAdd: (file: File, recipe?: StudioRecipe) => void = () => undefined
) => {
  await page.viewport(1200, 800);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <StudioPanel
        initialTool="mockups"
        onAdd={onAdd}
        onClose={() => undefined}
        selectedImage={swatch()}
      />
    )
  );
  await wait(400);
};

const button = (name: string) => {
  const found = [
    ...document.querySelectorAll<HTMLButtonElement>("button"),
  ].find((b) => b.textContent?.trim() === name);
  if (!found) {
    throw new Error(`no button "${name}"`);
  }
  return found;
};

it("lists the Mockup Studio and opens on the phone", {
  timeout: GPU_TIMEOUT,
}, async () => {
  await open();
  expect(button("Mockup Studio").getAttribute("aria-pressed")).toBe("true");
  expect(button("Phone").getAttribute("aria-pressed")).toBe("true");
  expect(document.querySelector(".svg3d__canvas")).not.toBeNull();
});

it("adds the mockup as a picture, with how it was made", {
  timeout: GPU_TIMEOUT,
}, async () => {
  const added: { file: File; recipe?: StudioRecipe }[] = [];
  await open((file, recipe) => {
    added.push({ file, recipe });
  });
  act(() => button("Laptop").click());
  const wide = [...document.querySelectorAll<HTMLElement>(".svg3d__size")].find(
    (l) => l.textContent?.startsWith("Wide")
  );
  act(() => wide?.click());
  await wait(200);
  act(() => button("Add to the board").click());
  for (let i = 0; i < 40 && added.length === 0; i += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: polling for the add
    await wait(50);
  }
  expect(added).toHaveLength(1);
  const [made] = added;
  expect(made.file.type).toBe("image/png");
  const bitmap = await createImageBitmap(made.file);
  expect([bitmap.width, bitmap.height]).toEqual([2560, 1440]);
  expect(made.recipe?.tool).toBe("mockups");
  expect(JSON.parse(String(made.recipe?.values.settings)).kind).toBe("laptop");
});

it("shows a book template as its photograph, without the 3D settings", {
  timeout: GPU_TIMEOUT,
}, async () => {
  await open();
  act(() => button("Face up").click());
  await wait(100);
  expect(button("Face up").getAttribute("aria-pressed")).toBe("true");
  expect(document.querySelector(".svg3d__canvas")?.hasAttribute("hidden")).toBe(
    true
  );
  expect(document.body.textContent).not.toContain("Shadow");
});

it("carries the item the Studio is opened on", () => {
  const heard: [string, string | undefined][] = [];
  const stop = onOpenStudio((tool, item) => heard.push([tool, item]));
  openStudio("mockups", "item-1");
  openStudio("gradient");
  stop();
  expect(heard).toEqual([
    ["mockups", "item-1"],
    ["gradient", undefined],
  ]);
});
