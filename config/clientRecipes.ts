import { descendantsOf, type GraphWire, topologicalOrder } from "./graph.ts";
import { type NodeCapability, nodeTypeFor } from "./nodeTypes.ts";
import type { DeclaredInput, RecipeGraph, RecipeNode } from "./recipes.ts";

/**
 * A board recipe as a client runs it.
 *
 * The admin builds a flow of nodes on a board and saves it as a recipe
 * (config/recipes.ts). Opening it to clients turns its open parts into fields:
 * the inputs left unwired, and the words typed on its nodes. Each field is
 * either the client's to fill in or fixed by the admin, and words already there
 * are the base prompt: the client's words are added to them, and the client
 * never sees them.
 *
 * Shared by the endpoint that runs it, the admin's setup and the client's form.
 * Free of browser and Node globals, like every module in this directory.
 */

export const DEFAULT_MONTHLY_LIMIT = 50;
export const MAX_MONTHLY_LIMIT = 10_000;
export const MAX_CLIENT_WORDS = 1000;
export const MAX_BASE_WORDS = 4000;
export const MAX_FIELD_LABEL = 80;

/** Where the client's words go in a base prompt. Without it, at the end. */
export const CLIENT_TOKEN = "{client}";

export type FieldKind = "picture" | "words";
export type FieldMode = "client" | "fixed";

/** An open part of a recipe, as the graph has it. */
export interface RecipeField {
  /** The words the node already holds: the base prompt. Empty for an input. */
  base: string;
  key: string;
  kind: FieldKind;
  label: string;
  nodeKey: string;
  /** The input it feeds, or null for words kept on the node itself. */
  port: string | null;
}

/** What the admin decided about one field. */
export interface FieldSetting {
  key: string;
  kind: FieldKind;
  label: string;
  mode: FieldMode;
  /** Words: the hidden base prompt. Picture: the one always used, if fixed. */
  value: string;
}

/** A field as the client gets it: nothing of the base prompt in it. */
export interface ClientField {
  key: string;
  kind: FieldKind;
  label: string;
  /** Words with a base prompt behind them can be left empty. */
  required: boolean;
}

export interface ClientRunImage {
  height: number | null;
  /** Already in a collection of theirs. */
  saved: boolean;
  url: string;
  width: number | null;
}

export interface ClientRun {
  createdAt: string;
  error: string | null;
  id: string;
  images: ClientRunImage[];
  recipeId: string;
  status: "failed" | "running" | "succeeded";
  /** Steps finished, of how many. */
  step: number;
  steps: number;
}

export interface ClientRecipe {
  fields: ClientField[];
  id: string;
  /** Pictures left this month. */
  left: number;
  limit: number;
  name: string;
  runs: ClientRun[];
}

export interface ClientRecipes {
  /** Where they may save a picture. Empty: a collection is made for them. */
  libraries: { id: string; name: string }[];
  recipes: ClientRecipe[];
}

export interface RecipeClient {
  email: string;
  /** Pictures made this month. */
  used: number;
  userId: string;
}

/** What the admin's setup shows for one recipe. */
export interface RecipeSetup {
  clients: RecipeClient[];
  fields: FieldSetting[];
  /** The last run that failed, in its own words. */
  lastError: string | null;
  limit: number;
  /** Why clients cannot run it, or null when they can. */
  problem: string | null;
  /** Saved at least once, so it can be shared. */
  ready: boolean;
}

/** The generators a server can call with no canvas open. */
const SERVER_CAPABILITIES: readonly NodeCapability[] = [
  "fal.describe",
  "fal.image",
  "magnific.icon",
];
const PICTURE_CAPABILITIES: readonly NodeCapability[] = [
  "fal.image",
  "magnific.icon",
];

const capabilityOf = (node: RecipeNode): NodeCapability | undefined =>
  nodeTypeFor(node.nodeType)?.capability;

const makesPictures = (node: RecipeNode): boolean => {
  const capability = capabilityOf(node);
  return capability !== undefined && PICTURE_CAPABILITIES.includes(capability);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A recipe's wires, in the shape the graph helpers read. */
export const graphWiresOf = (graph: RecipeGraph): GraphWire[] =>
  graph.wires.map((wire, index) => ({
    id: `w${index + 1}`,
    sourceItemId: wire.from,
    sourcePort: wire.fromPort,
    targetItemId: wire.to,
    targetPort: wire.toPort,
  }));

/** The pictures the client gets: those nothing else is made from. */
export const finalNodesOf = (graph: RecipeGraph): string[] => {
  const wires = graphWiresOf(graph);
  const pictures = new Set(
    graph.nodes.filter(makesPictures).map((node) => node.key)
  );
  return [...pictures].filter(
    (key) =>
      ![...descendantsOf(wires, key)].some((after) => pictures.has(after))
  );
};

/**
 * The nodes to run, in order: only what a final picture is made from. A node
 * off to the side would cost money for something nobody sees.
 */
export const runOrderOf = (graph: RecipeGraph): string[] => {
  const wires = graphWiresOf(graph);
  const finals = new Set(finalNodesOf(graph));
  const byKey = new Map(graph.nodes.map((node) => [node.key, node]));
  const { order } = topologicalOrder(
    graph.nodes.map((node) => ({
      id: node.key,
      kind: "op",
      nodeType: node.nodeType,
    })),
    wires
  );
  return (order ?? []).filter((key) => {
    const node = byKey.get(key);
    if (!(node && capabilityOf(node))) {
      return false;
    }
    return (
      finals.has(key) ||
      [...descendantsOf(wires, key)].some((after) => finals.has(after))
    );
  });
};

/** Why clients cannot run this recipe, or null when they can. */
export const clientProblemOf = (
  graph: RecipeGraph,
  declared: readonly DeclaredInput[]
): string | null => {
  for (const node of graph.nodes) {
    const type = nodeTypeFor(node.nodeType);
    if (!type) {
      return `This recipe has a node that no longer exists (${node.nodeType}).`;
    }
    if (type.capability && !SERVER_CAPABILITIES.includes(type.capability)) {
      return `This recipe has a ${type.label} node. That one needs the canvas open, so a client can't run it. Save the recipe without it.`;
    }
  }
  if (declared.some((input) => input.type === "video")) {
    return "This recipe asks for a video. Clients can give words and pictures only.";
  }
  if (finalNodesOf(graph).length === 0) {
    return "This recipe makes no picture. It needs a Generate or an Icon node.";
  }
  if (runOrderOf(graph).length === 0) {
    return "The connections in this recipe form a loop.";
  }
  return null;
};

/** The setting a node keeps its typed words in, if it has any. */
const wordsKeyOf = (node: RecipeNode): "prompt" | "text" | null => {
  if (node.nodeType === "prompt") {
    return "text";
  }
  return makesPictures(node) ? "prompt" : null;
};

const textOf = (value: unknown): string =>
  typeof value === "string" ? value : "";

/** Every open part of a recipe: unwired inputs first, then typed words. */
export const recipeFieldsOf = (
  graph: RecipeGraph,
  declared: readonly DeclaredInput[]
): RecipeField[] => {
  const fields: RecipeField[] = [];
  const seen = new Map<string, number>();
  for (const input of declared) {
    // Two wires into one port are two inputs with the same key.
    const count = (seen.get(input.key) ?? 0) + 1;
    seen.set(input.key, count);
    const kind: FieldKind = input.type === "text" ? "words" : "picture";
    const name = kind === "words" ? "Words" : "Picture";
    fields.push({
      base: "",
      key: count === 1 ? input.key : `${input.key}#${count}`,
      kind,
      label: count === 1 ? name : `${name} ${count}`,
      nodeKey: input.nodeKey,
      port: input.port,
    });
  }
  const wires = graphWiresOf(graph);
  const running = new Set(runOrderOf(graph));
  for (const node of graph.nodes) {
    // Words that reach no picture would be a field that does nothing.
    const isUsed =
      running.has(node.key) ||
      [...descendantsOf(wires, node.key)].some((after) => running.has(after));
    const key = isUsed ? wordsKeyOf(node) : null;
    // A wired prompt beats a typed one, so typed words there do nothing.
    const isWired =
      graph.wires.some((w) => w.to === node.key && w.toPort === "prompt") ||
      declared.some((d) => d.nodeKey === node.key && d.port === "prompt");
    if (!key || isWired) {
      continue;
    }
    fields.push({
      base: textOf(node.config[key]),
      key: `${node.key}:${key}`,
      kind: "words",
      label: "What do you want to see?",
      nodeKey: node.key,
      port: null,
    });
  }
  return fields;
};

/**
 * The admin's settings for every field the recipe has now. A field they have
 * not decided on yet gets a start: inputs and the first prompt are the
 * client's, the other prompts stay as they are.
 */
export const fieldSettingsOf = (
  fields: readonly RecipeField[],
  saved: unknown
): FieldSetting[] => {
  const byKey = new Map<string, Record<string, unknown>>();
  for (const entry of Array.isArray(saved) ? saved : []) {
    if (isRecord(entry) && typeof entry.key === "string") {
      byKey.set(entry.key, entry);
    }
  }
  const firstPrompt = fields.find((field) => field.port === null)?.key;
  return fields.map((field) => {
    const entry = byKey.get(field.key);
    const isClients = field.port !== null || field.key === firstPrompt;
    let mode: FieldMode = isClients ? "client" : "fixed";
    if (entry?.mode === "client" || entry?.mode === "fixed") {
      ({ mode } = entry);
    }
    return {
      key: field.key,
      kind: field.kind,
      label:
        textOf(entry?.label).trim().slice(0, MAX_FIELD_LABEL) || field.label,
      mode,
      value: entry
        ? textOf(entry.value).slice(0, MAX_BASE_WORDS)
        : field.base.slice(0, MAX_BASE_WORDS),
    };
  });
};

const withoutToken = (base: string): string =>
  base.split(CLIENT_TOKEN).join("").trim();

/** What is sent for a words field: the base prompt with the client's in it. */
export const composeWords = (base: string, words: string): string => {
  const said = words.trim();
  if (!said) {
    return withoutToken(base);
  }
  if (base.includes(CLIENT_TOKEN)) {
    // Split and joined, not replaced: "$&" in a client's words stays words.
    return base.split(CLIENT_TOKEN).join(said).trim();
  }
  return [base.trim(), said].filter(Boolean).join("\n");
};

/** The fields a client fills in, with nothing hidden left in them. */
export const clientFieldsOf = (
  settings: readonly FieldSetting[]
): ClientField[] =>
  settings
    .filter((setting) => setting.mode === "client")
    .map(({ key, kind, label, value }) => ({
      key,
      kind,
      label,
      required: kind === "picture" || withoutToken(value) === "",
    }));
