import {
  composeWords,
  type FieldSetting,
  recipeFieldsOf,
} from "../../config/clientRecipes.js";
import { OUTPUT_PORT_KEY } from "../../config/ports.js";
import type { BoardItemRow, BoardWireRow } from "./boards.js";
import type { NodeProgress, VersionContent } from "./clientRecipeStore.js";

/**
 * A client's run as board rows, without a board.
 *
 * The code that runs a node reads a board's items and wires (run/prepare.ts).
 * Given the same shapes in memory it runs a recipe unchanged, so a client's
 * picture is made exactly as the canvas would make it, and no board is left
 * behind for each run.
 *
 * Pure: the recipe, the answers and the results so far in, rows out.
 */

const blankRow = (id: string): BoardItemRow => ({
  body: null,
  config: null,
  created_at: "",
  credit_name: null,
  credit_url: null,
  height: 0,
  id,
  image_url: null,
  kind: "op",
  photo_id: null,
  thumb_url: null,
  width: 0,
  x: 0,
  y: 0,
  z_index: 0,
});

/** What a field sends: the admin's value, with the client's where it is theirs. */
const sentBy = (
  setting: FieldSetting,
  inputs: Readonly<Record<string, string>>
): string => {
  const given = setting.mode === "client" ? (inputs[setting.key] ?? "") : "";
  if (setting.kind === "words") {
    return composeWords(setting.value, given);
  }
  return setting.mode === "client" ? given : setting.value;
};

export const runRowsOf = (
  version: VersionContent,
  settings: readonly FieldSetting[],
  inputs: Readonly<Record<string, string>>,
  progress: Readonly<Record<string, NodeProgress>>
): { rows: BoardItemRow[]; wires: BoardWireRow[] } => {
  const { declaredInputs, graph } = version;
  const byKey = new Map(settings.map((setting) => [setting.key, setting]));
  const typed = new Map<string, Record<string, string>>();
  const sources: BoardItemRow[] = [];
  const wires: BoardWireRow[] = graph.wires.map((wire, index) => ({
    id: `w${index + 1}`,
    source_item_id: wire.from,
    source_port: wire.fromPort,
    target_item_id: wire.to,
    target_port: wire.toPort,
  }));

  for (const field of recipeFieldsOf(graph, declaredInputs)) {
    const setting = byKey.get(field.key);
    const value = setting ? sentBy(setting, inputs) : field.base;
    if (field.port === null) {
      // Words on the node itself: its key is "<node>:<setting>".
      const name = field.key.slice(field.nodeKey.length + 1);
      typed.set(field.nodeKey, { ...typed.get(field.nodeKey), [name]: value });
      continue;
    }
    if (!value) {
      continue;
    }
    const id = `in:${field.key}`;
    sources.push(
      field.kind === "words"
        ? { ...blankRow(id), body: value, kind: "text" }
        : { ...blankRow(id), image_url: value, kind: "reference" }
    );
    wires.push({
      id: `w:${field.key}`,
      source_item_id: id,
      source_port: OUTPUT_PORT_KEY,
      target_item_id: field.nodeKey,
      target_port: field.port,
    });
  }

  const nodes = graph.nodes.map((node) => ({
    ...blankRow(node.key),
    config: { ...node.config, ...typed.get(node.key) },
    height: node.height,
    node_type: node.nodeType,
    result: progress[node.key]?.result ?? null,
    run_state: progress[node.key]?.done ? "succeeded" : "idle",
    width: node.width,
    x: node.dx,
    y: node.dy,
  }));
  return { rows: [...nodes, ...sources], wires };
};
