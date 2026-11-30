import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { NewSvgButton } from "../../../../src/boards/svgEditor/NewSvgButton";
import {
  blankSvg,
  clampSide,
  placedSize,
} from "../../../../src/boards/svgEditor/newSvg";

it("makes an empty drawing of the size asked for", () => {
  const svg = blankSvg(1080, 1350);
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  expect(root.getAttribute("width")).toBe("1080");
  expect(root.getAttribute("height")).toBe("1350");
  expect(root.getAttribute("viewBox")).toBe("0 0 1080 1350");
  expect(root.children).toHaveLength(0);
});

it("keeps a typed size to whole pixels a file can hold", () => {
  expect(clampSide(0)).toBe(1);
  expect(clampSide(12.6)).toBe(13);
  expect(clampSide(99_999)).toBe(20_000);
  expect(clampSide(Number.NaN)).toBe(1);
});

it("places a large drawing on the board at a working size, in shape", () => {
  expect(placedSize(1920, 1080)).toEqual({ height: 270, width: 480 });
  expect(placedSize(100, 50)).toEqual({ height: 50, width: 100 });
});

it("offers sizes, and a typed size, from the rail's New SVG button", async () => {
  const onCreate = vi.fn();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => root.render(<NewSvgButton onCreate={onCreate} />));
  const open = () =>
    (host.querySelector('[aria-label="New SVG"]') as HTMLButtonElement).click();

  await act(open);
  const wide = [...host.querySelectorAll(".new-svg__size")].find((b) =>
    b.textContent?.startsWith("Wide")
  ) as HTMLButtonElement;
  await act(() => wide.click());
  expect(onCreate).toHaveBeenLastCalledWith(1920, 1080);
  expect(host.querySelector(".new-svg__panel")).toBeNull();

  await act(open);
  const [w, h] = host.querySelectorAll<HTMLInputElement>(
    ".new-svg__field input"
  );
  const type = (input: HTMLInputElement | undefined, value: string) => {
    if (!input) {
      return;
    }
    const set = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set;
    set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  await act(() => {
    type(w, "300");
    type(h, "200");
  });
  await act(() =>
    (host.querySelector(".new-svg__custom") as HTMLFormElement).requestSubmit()
  );
  expect(onCreate).toHaveBeenLastCalledWith(300, 200);
  await act(() => root.unmount());
  host.remove();
});
