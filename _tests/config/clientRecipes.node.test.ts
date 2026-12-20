import { describe, expect, it } from "vitest";
import {
  clientFieldsOf,
  clientProblemOf,
  composeWords,
  fieldSettingsOf,
  finalNodesOf,
  recipeFieldsOf,
  runOrderOf,
} from "../../config/clientRecipes.js";
import type { NodeTypeId } from "../../config/nodeTypes.js";
import type { DeclaredInput, RecipeGraph } from "../../config/recipes.js";

/** A board recipe as a client runs it: its fields, its order, what is hidden. */

const node = (
  key: string,
  nodeType: NodeTypeId,
  config: Record<string, unknown> = {}
) => ({ config, dx: 0, dy: 0, height: 100, key, nodeType, width: 100 });
const wire = (from: string, to: string, toPort: string) => ({
  from,
  fromPort: "out",
  to,
  toPort,
});

/** Prompt → Generate → Generate, with a picture left open on the first. */
const GRAPH: RecipeGraph = {
  nodes: [
    node("n3", "generate", { prompt: "make it grainy" }),
    node("n2", "generate"),
    node("n1", "prompt", { text: "SECRET studio light" }),
  ],
  wires: [wire("n1", "n2", "prompt"), wire("n2", "n3", "image")],
};
const PICTURE: DeclaredInput = {
  key: "n2.image",
  label: "image",
  nodeKey: "n2",
  port: "image",
  required: true,
  type: "image",
};

describe("what runs", () => {
  it("goes in order and gives only the last picture", () => {
    expect(runOrderOf(GRAPH)).toEqual(["n2", "n3"]);
    expect(finalNodesOf(GRAPH)).toEqual(["n3"]);
  });

  it("skips a node that no final picture is made from", () => {
    const graph = {
      ...GRAPH,
      nodes: [...GRAPH.nodes, node("n4", "describe")],
      wires: [...GRAPH.wires, wire("n3", "n4", "image")],
    };
    expect(runOrderOf(graph)).toEqual(["n2", "n3"]);
  });

  it("refuses a node that only the canvas can draw", () => {
    const graph = { nodes: [...GRAPH.nodes, node("n4", "mockup")], wires: [] };
    expect(clientProblemOf(graph, [])).toContain("Mockup");
    expect(clientProblemOf(GRAPH, [PICTURE])).toBeNull();
  });

  it("refuses a recipe that makes no picture", () => {
    const graph = { nodes: [node("n1", "prompt")], wires: [] };
    expect(clientProblemOf(graph, [])).toContain("no picture");
  });
});

describe("the fields", () => {
  const fields = recipeFieldsOf(GRAPH, [PICTURE, PICTURE]);
  const settings = fieldSettingsOf(fields, null);

  it("are the open inputs and the typed prompts, each with its own key", () => {
    expect(fields.map((field) => field.key)).toEqual([
      "n2.image",
      "n2.image#2",
      "n3:prompt",
      "n1:text",
    ]);
  });

  it("leaves out words that reach no picture", () => {
    const graph = {
      ...GRAPH,
      nodes: [...GRAPH.nodes, node("n9", "prompt", { text: "loose" })],
    };
    expect(
      recipeFieldsOf(graph, []).some((field) => field.nodeKey === "n9")
    ).toBe(false);
  });

  it("keeps the admin's choice, and drops a key the recipe lost", () => {
    const next = fieldSettingsOf(fields, [
      { key: "n1:text", label: "Scene", mode: "client", value: "base" },
      { key: "gone", mode: "client", value: "x" },
    ]);
    expect(next).toHaveLength(4);
    expect(next.at(-1)).toMatchObject({
      label: "Scene",
      mode: "client",
      value: "base",
    });
  });

  it("never sends the base prompt to the client", () => {
    const all = settings.map((s) => ({ ...s, mode: "client" as const }));
    const sent = JSON.stringify(clientFieldsOf(all));
    expect(sent).not.toContain("SECRET");
    expect(sent).not.toContain("grainy");
  });
});

describe("the prompt that is sent", () => {
  it("adds the client's words after the base", () => {
    expect(composeWords("studio light", " a red chair ")).toBe(
      "studio light\na red chair"
    );
  });

  it("puts them where the token is, exactly as typed", () => {
    expect(composeWords("a {client}, on white", "$& chair")).toBe(
      "a $& chair, on white"
    );
  });

  it("is the base alone, with no token left, when they say nothing", () => {
    expect(composeWords("studio light {client}", "")).toBe("studio light");
  });
});
