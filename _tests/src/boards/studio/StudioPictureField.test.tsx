import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  type BoardRecipe,
  BoardRecipesContext,
} from "../../../../src/boards/studio/imageShelf";
import { studioPickOf } from "../../../../src/boards/studio/layouts/studioBackground";
import type { StudioPreset } from "../../../../src/boards/studio/presets";
import { StudioPictureField } from "../../../../src/boards/studio/StudioPictureField";

/**
 * Logo Type's "Shape (from another tool)": a saved Shapes setting, or a
 * Shapes picture on the board, picked straight from the first menu.
 */
const SAVED: StudioPreset[] = [
  {
    id: "s1",
    name: "Sunburst",
    tool: "shapes",
    updatedAt: "now",
    values: { count: 7, shape: "star" },
  },
];
vi.stubGlobal("fetch", () => Promise.resolve(Response.json(SAVED)));

const ON_BOARD: BoardRecipe[] = [
  {
    recipe: {
      image: null,
      size: { h: 100, w: 100 },
      tool: "shapes",
      values: { count: 3, shape: "circle" },
    },
    url: "https://x.test/shapes.svg",
  },
];

const mount = () => {
  const seen = { value: "" };
  function Harness() {
    const [value, setValue] = useState("");
    seen.value = value;
    return (
      <BoardRecipesContext.Provider value={ON_BOARD}>
        <StudioPictureField label="Shape" onChange={setValue} value={value} />
      </BoardRecipesContext.Provider>
    );
  }
  const host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host).render(<Harness />));
  return seen;
};

const choose = async (option: string) => {
  await userEvent.click(
    document.querySelector('[aria-label="Shape"]') as Element
  );
  const item = [...document.querySelectorAll('[role="option"]')].find((o) =>
    o.textContent?.includes(option)
  );
  expect(item).toBeTruthy();
  await userEvent.click(item as Element);
};

it("offers a saved Shapes setting in the first menu", async () => {
  const seen = mount();
  await vi.waitFor(() => {
    expect(document.body.textContent).toBeDefined();
  });
  await choose("Saved Shapes: Sunburst");
  const pick = studioPickOf(seen.value);
  expect(pick?.tool).toBe("shapes");
  expect(pick?.values.count).toBe(7);
  expect(pick?.values.shape).toBe("star");
  document.body.replaceChildren();
});

it("offers a Shapes picture on the board in the first menu", async () => {
  const seen = mount();
  await choose("Shapes on the board (1)");
  const pick = studioPickOf(seen.value);
  expect(pick?.values.count).toBe(3);
  expect(pick?.values.shape).toBe("circle");
  document.body.replaceChildren();
});
