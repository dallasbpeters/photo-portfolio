import { describe, expect, it } from "vitest";
import type { BoardItemRow } from "../../../../../api/_lib/boards.js";
import { parseInstanceConfig } from "../../../../../api/_lib/layerConfig.js";
import {
  outputsOf,
  singleOutputOf,
} from "../../../../../api/boards/[id]/run/outputs.js";
import { checkWire, type GraphWire } from "../../../../../config/graph.js";

/**
 * A kit node (config/componentNodes.ts) wired into the graph: its slot ports
 * are accepted by the same wire rules as every other output, and a run sends
 * what was set on the copy — read off the wire's own port.
 */

const COMPONENT = "00000000-0000-4000-8000-000000000001";

const note = {
  component: COMPONENT,
  ports: [
    { key: "slot:text", label: "Text", type: "text" },
    { key: "slot:picture", label: "Picture", type: "image" },
  ],
  props: { picture: "https://example.test/p.png", text: "a red kite" },
};

const row = (id: string, fields: Partial<BoardItemRow>): BoardItemRow => ({
  body: null,
  config: {},
  created_at: "",
  credit_name: null,
  credit_url: null,
  height: 10,
  id,
  image_url: null,
  kind: "op",
  photo_id: null,
  thumb_url: null,
  width: 10,
  x: 0,
  y: 0,
  z_index: 0,
  ...fields,
});

const wire = (
  sourcePort: string,
  targetPort: string
): Omit<GraphWire, "id"> => ({
  sourceItemId: "node",
  sourcePort,
  targetItemId: "gen",
  targetPort,
});

const items = [
  { config: note, id: "node", kind: "component" },
  { id: "gen", kind: "op", nodeType: "generate" },
];

describe("a kit node in the graph", () => {
  it("wires its words into a prompt and its picture into an image input", () => {
    expect(checkWire(items, [], wire("slot:text", "prompt")).ok).toBe(true);
    expect(checkWire(items, [], wire("slot:picture", "image")).ok).toBe(true);
  });

  it("refuses a slot into an input of the other type", () => {
    const check = checkWire(items, [], wire("slot:text", "image"));
    expect(check.ok).toBe(false);
  });

  it("refuses a port the copy does not offer", () => {
    expect(checkWire(items, [], wire("slot:nope", "prompt")).ok).toBe(false);
  });

  it("sends the value set on the copy, for the port the wire leaves", () => {
    const node = row("node", { config: note, kind: "component" });
    expect(singleOutputOf(node, [node], [], 0, "slot:text")).toBe("a red kite");
    expect(outputsOf(node, [node], [], 0, "slot:picture")).toEqual([
      "https://example.test/p.png",
    ]);
  });

  it("sends nothing from a slot left as the kit's placeholder", () => {
    const node = row("node", {
      config: { ...note, props: {} },
      kind: "component",
    });
    expect(outputsOf(node, [node], [], 0, "slot:text")).toEqual([]);
  });

  it("keeps the port snapshot when a board is saved", () => {
    const saved = parseInstanceConfig(note);
    expect(saved?.ports).toEqual(note.ports);
    // A port that is not a slot's is dropped.
    const odd = parseInstanceConfig({
      ...note,
      ports: [{ key: "out", label: "x", type: "text" }],
    });
    expect(odd?.ports).toBeUndefined();
  });
});
