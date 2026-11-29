import { randomUUID } from "node:crypto";
import {
  type AgentKitNode,
  describeKitNode,
  kitNodeConfig,
  nodeRoleOf,
  slotByRef,
  slotValueError,
} from "../../config/componentNodes.js";
import { cleanProps } from "./brandComponents.js";
import { type McpTool, ToolError } from "./mcp.js";
import type { ToolCtx } from "./mcpTools.js";

/**
 * A brand's whiteboard nodes — Note, Image, Drawing (config/componentNodes.ts)
 * — for outside agents: list them, place one on a board, fill its slots.
 * Built with the same helpers as the board and the canvas agent, so a node
 * placed here is the node a person would place, ports and all.
 *
 * A board open in the editor keeps what it has; reloading it shows the
 * change, as with the other canvas tools.
 */

const UUID = /^[0-9a-f-]{36}$/i;

const uuidOf = (value: unknown, what: string): string => {
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new ToolError(`${what} must be a UUID`);
  }
  return value;
};

interface ComponentRow {
  height: number;
  id: string;
  name: string;
  placement: unknown;
  props: unknown;
  width: number;
}

const asNode = (
  row: ComponentRow
): AgentKitNode & { height: number; width: number } => ({
  height: Number(row.height),
  id: row.id,
  name: row.name,
  placement:
    row.placement && typeof row.placement === "object"
      ? (row.placement as { node?: unknown })
      : {},
  props: cleanProps(row.props),
  width: Number(row.width),
});

const valuesOf = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};

const listKitNodes: McpTool<ToolCtx> = {
  description:
    "List a brand kit's whiteboard nodes (Note, Image, Drawing): each one's component id, slots (words, a picture, a drawing) and the port key a slot wires out from. Use list_brand_kits for the kit id.",
  inputSchema: {
    properties: { kit: { description: "Brand kit UUID", type: "string" } },
    required: ["kit"],
    type: "object",
  },
  name: "list_kit_nodes",
  run: async (args, { sql }) => {
    const rows = (await sql`
      SELECT id, name, width, height, placement, props FROM brand_components
      WHERE brand_kit_id = ${uuidOf(args.kit, "kit")} AND placement ? 'node'
      ORDER BY lower(name)
    `) as ComponentRow[];
    return rows
      .map(asNode)
      .filter((c) => nodeRoleOf(c))
      .map((c) => describeKitNode(c));
  },
};

const addKitNode: McpTool<ToolCtx> = {
  description:
    "Place one of a brand's whiteboard nodes on a board, optionally filling its slots by name or id: words for a Note, an https picture address for an Image or Drawing. Read list_kit_nodes for the component id.",
  inputSchema: {
    properties: {
      board: { description: "Board UUID from the canvas URL", type: "string" },
      component: { description: "The node's component id", type: "string" },
      values: { description: "Slot values by slot name or id", type: "object" },
      x: { description: "Left edge, in canvas units", type: "number" },
      y: { description: "Top edge, in canvas units", type: "number" },
    },
    required: ["board", "component"],
    type: "object",
  },
  name: "add_kit_node",
  run: async (args, { sql }) => {
    const board = uuidOf(args.board, "board");
    const [row] = (await sql`
      SELECT id, name, width, height, placement, props FROM brand_components
      WHERE id = ${uuidOf(args.component, "component")}
    `) as ComponentRow[];
    const component = row ? asNode(row) : null;
    if (!(component && nodeRoleOf(component))) {
      throw new ToolError("That component is not a whiteboard node.");
    }
    let config: Record<string, unknown>;
    try {
      config = kitNodeConfig(component, valuesOf(args.values));
    } catch (e) {
      throw new ToolError(e instanceof Error ? e.message : String(e), {
        cause: e,
      });
    }
    const id = randomUUID();
    const x = typeof args.x === "number" ? Math.round(args.x) : 0;
    const y = typeof args.y === "number" ? Math.round(args.y) : 0;
    const inserted = await sql`
      INSERT INTO board_items (id, board_id, kind, config, x, y, width, height, z_index, rotation)
      SELECT ${id}, b.id, 'component', ${JSON.stringify(config)}::jsonb,
        ${x}, ${y}, ${component.width}, ${component.height},
        coalesce((SELECT max(z_index) FROM board_items WHERE board_id = b.id), 0) + 1, 0
      FROM boards b WHERE b.id = ${board}
      RETURNING id
    `;
    if (inserted.length === 0) {
      throw new ToolError("That board wasn't found.");
    }
    await sql`UPDATE boards SET updated_at = now() WHERE id = ${board}`;
    return { item: id, ...describeKitNode(component, valuesOf(config.props)) };
  },
  writes: true,
};

const setNodeSlot: McpTool<ToolCtx> = {
  description:
    "Fill one slot of a whiteboard node on a board: words for a text slot, an https picture address for a picture or drawing slot.",
  inputSchema: {
    properties: {
      board: { description: "Board UUID", type: "string" },
      item: { description: "The node's board item id", type: "string" },
      slot: { description: "The slot's name or id", type: "string" },
      value: {
        description: "Words, or a picture's https address",
        type: "string",
      },
    },
    required: ["board", "item", "slot", "value"],
    type: "object",
  },
  name: "set_node_slot",
  run: async (args, { sql }) => {
    const board = uuidOf(args.board, "board");
    const item = uuidOf(args.item, "item");
    const [row] = (await sql`
      SELECT c.id, c.name, c.width, c.height, c.placement, c.props,
        i.config->'props' AS values
      FROM board_items i
      JOIN brand_components c ON c.id::text = i.config->>'component'
      WHERE i.id = ${item} AND i.board_id = ${board} AND i.kind = 'component'
    `) as (ComponentRow & { values: unknown })[];
    const component = row ? asNode(row) : null;
    if (!(row && component && nodeRoleOf(component))) {
      throw new ToolError("That is not a whiteboard node on this board.");
    }
    const slot = slotByRef(component, args.slot);
    if (!slot) {
      throw new ToolError(
        `${component.name} has no slot ${String(args.slot)}.`
      );
    }
    const error = slotValueError(slot, args.value);
    if (error) {
      throw new ToolError(error);
    }
    await sql`
      UPDATE board_items
      SET config = jsonb_set(config, ${["props", slot.id]}::text[], to_jsonb(${args.value as string}::text), true)
      WHERE id = ${item} AND board_id = ${board}
    `;
    await sql`UPDATE boards SET updated_at = now() WHERE id = ${board}`;
    const values = { ...valuesOf(row.values), [slot.id]: args.value };
    return { item, ...describeKitNode(component, values) };
  },
  writes: true,
};

export const KIT_NODE_MCP_TOOLS = [listKitNodes, addKitNode, setNodeSlot];
