import type { Port, PortType } from "./nodeTypes.js";

/**
 * Kit components as whiteboard nodes.
 *
 * A brand kit already designs canvas components: layers, and properties a
 * copy may change. This makes some of them nodes — a Note, an Image, a
 * Drawing — by giving a property a *slot*: a behaviour on the board (type
 * into it, drop a picture on it, draw in it). A slot can also be a port, so
 * what is typed, dropped or drawn wires straight into Generate or a Prompt.
 *
 * The kit owns the look; the behaviours are a fixed library written here.
 * Everything is stored in the component's existing JSON (its placement and
 * props), so no column is added and no database needs migrating first.
 *
 * Dependency-free, like config/canvas.ts: the API, the canvas and the kit
 * editor all read it.
 */

export const NODE_ROLES = ["note", "image", "drawing"] as const;
export type NodeRole = (typeof NODE_ROLES)[number];

export const NODE_ROLE_LABELS: Record<NodeRole, string> = {
  drawing: "Drawing",
  image: "Image",
  note: "Note",
};

export const isNodeRole = (value: unknown): value is NodeRole =>
  typeof value === "string" &&
  (NODE_ROLES as readonly string[]).includes(value);

/**
 * What a slot does on the board.
 *
 *   edit    words typed straight into the node            (a text property)
 *   drop    a picture dropped, pasted or picked onto it   (a picture property)
 *   sketch  an area drawn in with the pen; the marks are  (a picture property)
 *           saved as an SVG and the slot holds its address
 */
export const SLOT_BEHAVIOURS = ["edit", "drop", "sketch"] as const;
export type SlotBehaviour = (typeof SLOT_BEHAVIOURS)[number];

export const SLOT_LABELS: Record<SlotBehaviour, string> = {
  drop: "Drop a picture",
  edit: "Type into it",
  sketch: "Draw in it",
};

/** The property type each behaviour works on. */
const SLOT_TYPE: Record<SlotBehaviour, "image" | "text"> = {
  drop: "image",
  edit: "text",
  sketch: "image",
};

export const isSlotBehaviour = (value: unknown): value is SlotBehaviour =>
  typeof value === "string" &&
  (SLOT_BEHAVIOURS as readonly string[]).includes(value);

/** Whether a behaviour can sit on a property of this type. */
export const slotFits = (slot: SlotBehaviour, type: string): boolean =>
  SLOT_TYPE[slot] === type;

/** The behaviours a property of this type may be given. */
export const slotsForType = (type: string): SlotBehaviour[] =>
  SLOT_BEHAVIOURS.filter((slot) => slotFits(slot, type));

/** The behaviour each kind of node is built around. */
export const ROLE_SLOT: Record<NodeRole, SlotBehaviour> = {
  drawing: "sketch",
  image: "drop",
  note: "edit",
};

/** The little of a property this module reads. */
export interface SlotProp {
  id: string;
  name: string;
  port?: boolean;
  slot?: SlotBehaviour;
  type: string;
}

/** The little of a component this module reads. */
export interface NodeComponent {
  placement: { node?: unknown };
  props: readonly SlotProp[];
}

/** The node a component is, or null for an ordinary component. */
export const nodeRoleOf = (component: NodeComponent | null): NodeRole | null =>
  component && isNodeRole(component.placement.node)
    ? component.placement.node
    : null;

/** The properties that do something on the board. */
export const slotsOf = (component: NodeComponent): SlotProp[] =>
  component.props.filter((p) => p.slot && slotFits(p.slot, p.type));

/**
 * A slot's port key. Stored on wires, so it is permanent: built from the
 * property's id, which never changes, not from its name, which does.
 */
export const slotPortKey = (propId: string): string => `slot:${propId}`;

/** The property a port key names, or null when it is not a slot's. */
export const propIdOfPort = (key: string): string | null =>
  key.startsWith("slot:") ? key.slice("slot:".length) : null;

/** What a node offers downstream: one port per slot marked as a port. */
export const nodePortsOf = (component: NodeComponent | null): Port[] => {
  if (!nodeRoleOf(component)) {
    return [];
  }
  return slotsOf(component as NodeComponent)
    .filter((p) => p.port)
    .map((p) => ({
      key: slotPortKey(p.id),
      label: p.name,
      type: p.type as PortType,
    }));
};
