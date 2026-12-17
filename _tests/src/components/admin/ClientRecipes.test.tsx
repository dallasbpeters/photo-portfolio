import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

// What the recipes request answers with. The admin, looking at a client's
// page, is answered with their own collections: a list, not recipes.
const answer = vi.hoisted(() => ({ list: null as unknown }));

vi.mock("../../../../src/components/admin/useClientRecipes", () => ({
  useClientRecipes: () => ({
    list: answer.list,
    save: vi.fn(),
    start: vi.fn(),
  }),
}));

const { ClientRecipes } = await import(
  "../../../../src/components/admin/ClientRecipes"
);

const roots: Root[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) {
    act(() => root.unmount());
  }
  document.body.replaceChildren();
});

const draw = () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<ClientRecipes />));
  return host;
};

it("draws nothing, rather than failing, when the answer is not a recipe list", () => {
  answer.list = [{ id: "c1", name: "A collection" }];
  expect(draw().textContent).toBe("");
});

it("draws nothing while the list is empty", () => {
  answer.list = { libraries: [], recipes: [] };
  expect(draw().textContent).toBe("");
});
