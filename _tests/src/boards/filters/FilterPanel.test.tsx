import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
// Previews are WebGL renders, which this headless browser can't draw.
vi.mock("../../../../src/boards/filters/filterRender", () => ({
  filterPreview: () => new Promise(() => undefined),
  flattenFilter: vi.fn(),
}));

const { FilterPanel } = await import(
  "../../../../src/boards/filters/FilterPanel"
);
const { FILTERS } = await import(
  "../../../../src/boards/filters/filterLibrary"
);

const PICTURE = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";

it("puts a filter on the picture, changes it, and takes it off", async () => {
  let item: BoardItem = {
    ...BLANK_ITEM,
    height: 200,
    id: "pic",
    imageUrl: PICTURE,
    kind: "reference",
    thumbUrl: PICTURE,
    width: 300,
    x: 0,
    y: 0,
    z: 1,
  };
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const draw = () =>
    root.render(
      <FilterPanel
        item={item}
        onClose={() => undefined}
        onPatch={(patch) => {
          item = { ...item, ...patch };
          draw();
        }}
      />
    );
  await act(draw);
  const tile = (name: string) =>
    [
      ...document.querySelectorAll<HTMLButtonElement>(".filter-tile__pick"),
    ].find((b) => b.textContent?.trim() === name);
  expect(tile("RisoPrint")).toBeTruthy();
  expect(document.querySelectorAll(".filter-tile__pick").length).toBe(
    FILTERS.length
  );

  await act(() => tile("Newsprint")?.click());
  expect(item.config).toEqual({ filter: { id: "newsprint", values: {} } });
  expect(document.body.textContent).toContain("Screen pitch");

  const remove = [...document.querySelectorAll("button")].find(
    (b) => b.textContent === "Remove"
  );
  await act(() => remove?.click());
  expect(item.config).toEqual({});
  await act(() => root.unmount());
  host.remove();
});
