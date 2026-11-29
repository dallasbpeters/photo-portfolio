import {
  type AgentKitNode,
  describeKitNode,
  isNodeRole,
  kitNodeConfig,
  NODE_ROLES,
  nodeRoleOf,
  slotByRef,
  slotValueError,
} from "../../../config/componentNodes";
import type { BoardItem, BoardWire } from "../../types";
import { instanceOf, newInstance } from "../components/model";
import { emptySpot } from "./boardSummary";

/**
 * The canvas agent's tools for the brand's whiteboard nodes — Note, Image,
 * Drawing (config/componentNodes.ts): see them, place them, fill their slots.
 * Placing and filling go through the same helpers as the board and the MCP
 * server, so an agent's node is exactly the node a person would make.
 */

interface Graph {
  items: BoardItem[];
  wires: BoardWire[];
}

type Input = Record<string, unknown>;

/** What these tools need from the board beyond the owner's other tools. */
export interface KitNodeContext {
  change: (next: BoardItem[]) => void;
  /** The active brand's node components. */
  kitNodes: () => AgentKitNode[];
  /** Saves the brand's starter node of a kind; null with no brand chosen. */
  makeKitNode: (role: string) => Promise<AgentKitNode | null>;
}

const valuesOf = (input: Input): Record<string, unknown> =>
  input.values &&
  typeof input.values === "object" &&
  !Array.isArray(input.values)
    ? (input.values as Record<string, unknown>)
    : {};

/** The brand's nodes, and the ones on the board with what is in their slots. */
const listKitNodes = (ctx: KitNodeContext, _input: Input, graph: Graph) => {
  const kit = ctx.kitNodes();
  const byId = new Map(kit.map((c) => [c.id, c]));
  return {
    brandNodes: kit.map((c) => describeKitNode(c)),
    kinds: NODE_ROLES,
    onBoard: graph.items.flatMap((item) => {
      const instance = instanceOf(item);
      const component = instance ? byId.get(instance.component) : null;
      return instance && component
        ? [{ itemId: item.id, ...describeKitNode(component, instance.props) }]
        : [];
    }),
  };
};

const addKitNode = async (ctx: KitNodeContext, input: Input, graph: Graph) => {
  const kit = ctx.kitNodes();
  let component =
    typeof input.componentId === "string"
      ? (kit.find((c) => c.id === input.componentId) ?? null)
      : null;
  if (!component) {
    if (!isNodeRole(input.role)) {
      throw new Error(
        `Give a role (${NODE_ROLES.join(", ")}) or a componentId`
      );
    }
    const { role } = input;
    component =
      kit.find((c) => nodeRoleOf(c) === role) ?? (await ctx.makeKitNode(role));
  }
  if (!component) {
    throw new Error("Choose a brand first: nodes are drawn in its look");
  }
  const spot = emptySpot(graph.items);
  const at = {
    x: typeof input.x === "number" ? Math.round(input.x) : spot.x,
    y: typeof input.y === "number" ? Math.round(input.y) : spot.y,
  };
  const placed = newInstance(component as never, at, graph.items);
  const item: BoardItem = {
    ...placed,
    config: kitNodeConfig(component, valuesOf(input)),
  };
  ctx.change([...graph.items, item]);
  return { itemId: item.id, ...describeKitNode(component, valuesOf(input)) };
};

const setNodeSlot = (ctx: KitNodeContext, input: Input, graph: Graph) => {
  const item = graph.items.find((i) => i.id === input.itemId);
  const instance = item ? instanceOf(item) : null;
  const component = instance
    ? ctx.kitNodes().find((c) => c.id === instance.component)
    : null;
  if (!(item && instance && component)) {
    throw new Error("That is not a Note, Image or Drawing node on this board");
  }
  const slot = slotByRef(component, input.slot);
  if (!slot) {
    throw new Error(`${component.name} has no slot ${String(input.slot)}`);
  }
  const error = slotValueError(slot, input.value);
  if (error) {
    throw new Error(error);
  }
  const props = { ...instance.props, [slot.id]: input.value as string };
  ctx.change(
    graph.items.map((i) =>
      i.id === item.id ? { ...i, config: { ...i.config, props } } : i
    )
  );
  return { itemId: item.id, ...describeKitNode(component, props) };
};

export const KIT_NODE_TOOLS: Record<
  string,
  (ctx: KitNodeContext, input: Input, graph: Graph) => unknown
> = {
  add_kit_node: addKitNode,
  list_kit_nodes: listKitNodes,
  set_node_slot: setNodeSlot,
};
