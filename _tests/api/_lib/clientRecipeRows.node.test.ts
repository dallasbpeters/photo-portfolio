import { expect, it } from "vitest";
import { runRowsOf } from "../../../api/_lib/clientRecipeRows.js";
import { prepare } from "../../../api/boards/[id]/run/prepare.js";
import { fieldSettingsOf, recipeFieldsOf } from "../../../config/clientRecipes";
import type { DeclaredInput, RecipeGraph } from "../../../config/recipes.js";

/** A client's run, as the rows the board's own run code reads. */

const at = { dx: 0, dy: 0, height: 10, width: 10 };
const graph: RecipeGraph = {
  nodes: [
    { ...at, config: { text: "base" }, key: "n1", nodeType: "prompt" },
    { ...at, config: { count: 2 }, key: "n2", nodeType: "generate" },
  ],
  wires: [{ from: "n1", fromPort: "out", to: "n2", toPort: "prompt" }],
};
const declaredInputs: DeclaredInput[] = [
  {
    key: "n2.image",
    label: "image",
    nodeKey: "n2",
    port: "image",
    required: true,
    type: "image",
  },
];
const settings = fieldSettingsOf(recipeFieldsOf(graph, declaredInputs), null);

it("hands a node the base prompt, the client's words and their picture", async () => {
  process.env.FAL_API_KEY = "test";
  const { rows, wires } = runRowsOf(
    { declaredInputs, graph, version: 1 },
    settings,
    { "n1:text": "a red chair", "n2.image": "https://files.example/a.jpg" },
    {}
  );
  const prepared = await prepare(rows, wires, "n2", true, []);
  expect(prepared.ready?.jobs).toHaveLength(2);
  expect(prepared.ready?.jobs[0]).toMatchObject({
    image: "https://files.example/a.jpg",
    prompt: "base\na red chair",
  });
});
