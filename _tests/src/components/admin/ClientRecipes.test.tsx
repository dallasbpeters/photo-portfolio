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

const preview = vi.hoisted(() => ({ recipes: [] as unknown[] }));

vi.mock("../../../../src/services/clientRecipesApi", () => ({
  clientRecipesApi: {
    preview: () => Promise.resolve({ libraries: [], recipes: preview.recipes }),
  },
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

const draw = (kitId?: string) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<ClientRecipes preview={kitId} />));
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

const settle = () => act(() => new Promise((done) => setTimeout(done, 0)));

it("shows the admin the recipes a brand's clients see, with Generate off", async () => {
  preview.recipes = [
    {
      fields: [
        { key: "subject", kind: "words", label: "Subject", required: true },
      ],
      id: "r1",
      left: 5,
      limit: 5,
      name: "Product shot",
      runs: [],
    },
  ];
  const host = draw("kit-1");
  await settle();
  expect(host.textContent).toContain("Product shot");
  expect(host.textContent).toContain("5 of 5 pictures left this month");
  const generate = [...host.querySelectorAll("button")].find(
    (b) => b.textContent === "Generate"
  );
  expect(generate?.disabled).toBe(true);
});

it("tells the admin when no recipe is shared with the brand's clients", async () => {
  preview.recipes = [];
  const host = draw("kit-2");
  await settle();
  expect(host.textContent).toContain("No recipe is shared");
});
