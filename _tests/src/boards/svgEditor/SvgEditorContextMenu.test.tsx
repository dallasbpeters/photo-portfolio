import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";

const saveSvgEdit = vi.fn(async (_id: string, _svg: string) => undefined);
vi.mock("../../../../src/boards/io/svgEditEvents", () => ({ saveSvgEdit }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const { SvgEditor } = await import(
  "../../../../src/boards/svgEditor/SvgEditor"
);

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect x="0" y="0" width="200" height="200" fill="#ff5500"/></svg>`;

const flush = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 60)));

it("opens a menu of actions at a right-click on a shape", async () => {
  await page.viewport(1280, 800);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() =>
    root.render(
      <SvgEditor
        itemId="item-menu"
        onClose={() => undefined}
        rect={new DOMRect(300, 120, 360, 360)}
        url={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(SVG)}`}
      />
    )
  );
  await flush();
  await flush();
  const canvas = document.querySelector(".svg-editor__canvas") as HTMLElement;
  await act(() => {
    canvas.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: 480,
        clientY: 300,
      })
    );
  });
  const menu = document.querySelector('[role="menu"]') as HTMLElement;
  expect(menu).not.toBeNull();
  const labels = [...menu.querySelectorAll("button")].map(
    (b) => b.firstChild?.textContent
  );
  expect(labels).toContain("Duplicate");
  expect(labels).toContain("Reverse path direction");
  const duplicate = [...menu.querySelectorAll("button")].find(
    (b) => b.firstChild?.textContent === "Duplicate"
  );
  await act(() => duplicate?.click());
  expect(document.querySelector('[role="menu"]')).toBeNull();
  // Two shapes now: the copy is in the saved file.
  await act(() =>
    [...document.querySelectorAll("button")]
      .find((b) => b.textContent === "Save")
      ?.click()
  );
  await flush();
  const saved = String(saveSvgEdit.mock.calls.at(-1)?.[1] ?? "");
  expect(saved.match(/<(rect|path)\b/g)?.length).toBe(2);
  await act(() => root.unmount());
  host.remove();
});
