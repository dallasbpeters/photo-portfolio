import "../../../../src/index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { recipeOf } from "../../../../src/boards/studio/types";

vi.mock("../../../../src/boards/brand/ActiveBrand", () => ({
  useActiveBrand: () => null,
  useBrandSwatches: () => null,
}));

const { StudioPanel } = await import(
  "../../../../src/boards/studio/StudioPanel"
);

/** How many different colors the preview holds: 1 is a blank canvas. */
const colorsIn = (canvas: HTMLCanvasElement) => {
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  const { data } = g.getImageData(0, 0, canvas.width, canvas.height);
  const seen = new Set<number>();
  for (let at = 0; at < data.length; at += 4 * 97) {
    seen.add(
      (data[at] ?? 0) * 65_536 + (data[at + 1] ?? 0) * 256 + (data[at + 2] ?? 0)
    );
  }
  return seen.size;
};

const signature = (canvas: HTMLCanvasElement) => canvas.toDataURL();

describe("Liquid Gradients in the Studio panel", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
  });

  it("previews live, follows its controls, and adds a WebP that can be reopened", async () => {
    await page.viewport(1200, 900);
    const onAdd = vi.fn();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root?.render(
        <StudioPanel
          initialTool="liquid"
          onAdd={onAdd}
          onClose={() => undefined}
        />
      )
    );
    const canvas = host.querySelector("canvas") as HTMLCanvasElement;
    expect(canvas).not.toBeNull();
    // The first frame waits on the GPU context and the worker: give it time.
    await vi.waitFor(() => expect(colorsIn(canvas)).toBeGreaterThan(20), {
      timeout: 10_000,
    });
    const silk = signature(canvas);

    // The Look menu is the shared Select: open it, then pick Marble.
    const look = host.querySelector<HTMLElement>(
      "[data-slot='select-trigger'][aria-label='Look']"
    );
    expect(look).not.toBeNull();
    await userEvent.click(look as HTMLElement);
    const marble = await vi.waitFor(() => {
      const found = [...document.querySelectorAll("[role='option']")].find(
        (o) => o.textContent?.startsWith("Marble")
      );
      if (!found) {
        throw new Error("Look menu not open");
      }
      return found as HTMLElement;
    });
    await userEvent.click(marble);
    await vi.waitFor(() => expect(signature(canvas)).not.toBe(silk));

    const add = [...host.querySelectorAll("button")].find(
      (b) => b.getAttribute("aria-label") === "Add to board"
    );
    await act(async () => {
      add?.click();
      await vi.waitFor(() => expect(onAdd).toHaveBeenCalled());
    });
    const [file, recipe] = onAdd.mock.calls[0] as [File, unknown];
    // A shader's pixels are a picture: saved as WebP, not an SVG or a PNG.
    expect(file.type).toBe("image/webp");
    expect(file.name).toBe("liquid-1080x1080.webp");
    const picture = await createImageBitmap(file);
    expect([picture.width, picture.height]).toEqual([1080, 1080]);
    // What it was made with rides along, so the layer opens in the Studio again.
    const kept = recipeOf({ studio: recipe });
    expect(kept?.tool).toBe("liquid");
    expect(kept?.values.look).toBe("marble");
  });
});
