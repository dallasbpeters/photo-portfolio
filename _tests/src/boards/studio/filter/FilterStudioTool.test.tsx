import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { StudioRecipe } from "../../../../../src/boards/studio/types";

/**
 * The Filter Studio: a picture through a filter, without a frame or a board
 * picture, added as a picture that keeps its filter for "Edit in Studio".
 */

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
// WebGL renders, which this headless browser can't draw.
vi.mock("../../../../../src/boards/filters/filterRender", () => ({
  filterPreview: () => new Promise(() => undefined),
  flattenFilter: () => Promise.resolve(new Blob(["x"], { type: "image/png" })),
}));
vi.mock("../../../../../src/boards/shaders/ShaderView", () => ({
  ShaderView: () => <div data-testid="shader" />,
}));
vi.mock("../../../../../src/boards/filters/myFilters", () => ({
  useMyFilters: () => ({
    filters: [],
    remove: vi.fn(),
    save: vi.fn(),
  }),
}));
vi.mock("../../../../../src/boards/studio/ImagePick", () => ({
  ImagePick: () => null,
}));

const { FilterStudioTool, FILTER_TOOL_ID } = await import(
  "../../../../../src/boards/studio/filter/FilterStudioTool"
);

const PICTURE = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";

const mount = async (node: React.ReactNode) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => root.render(node));
  return {
    button: (text: string) =>
      [...host.querySelectorAll("button")].find((b) =>
        b.textContent?.includes(text)
      ),
    host,
    unmount: async () => {
      await act(() => root.unmount());
      host.remove();
    },
  };
};

it("filters a picture and adds it to the board with its recipe", async () => {
  const onAdd = vi.fn();
  const view = await mount(
    <FilterStudioTool onAdd={onAdd} selectedImage={PICTURE} />
  );
  expect(view.button("Add to the board")?.disabled).toBe(true);
  await act(() => view.button("Newsprint")?.click());
  expect(view.host.textContent).toContain("Screen pitch");
  await act(() => view.button("Add to the board")?.click());
  await vi.waitFor(() => expect(onAdd).toHaveBeenCalled());
  const [file, recipe] = onAdd.mock.calls[0] as [File, StudioRecipe];
  expect(file.type).toBe("image/png");
  expect(recipe.tool).toBe(FILTER_TOOL_ID);
  expect(recipe.image).toBe(PICTURE);
  expect(JSON.parse(String(recipe.values.filter))).toMatchObject({
    id: "newsprint",
  });
  await view.unmount();
});

it("reopens a filtered picture on its filter and updates it in place", async () => {
  const onReplace = vi.fn();
  const recipe: StudioRecipe = {
    image: PICTURE,
    size: { h: 10, w: 10 },
    tool: FILTER_TOOL_ID,
    values: { filter: JSON.stringify({ id: "newsprint", values: {} }) },
  };
  const view = await mount(
    <FilterStudioTool editing={{ onReplace, recipe }} onAdd={vi.fn()} />
  );
  expect(view.host.textContent).toContain("Screen pitch");
  await act(() => view.button("Update the picture")?.click());
  await vi.waitFor(() => expect(onReplace).toHaveBeenCalled());
  await view.unmount();
});
