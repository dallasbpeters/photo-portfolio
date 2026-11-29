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

/*
 * A placed node's ports, kept on the copy.
 *
 * The graph is checked on the server, which validates wires without loading
 * kit designs. So each copy carries a snapshot of the ports its slots offer
 * (`config.ports`), refreshed by the canvas when the kit changes them, and a
 * port sends the value set on that copy — never the kit's placeholder words
 * or picture, which are not something to generate from.
 */

const PORT_KEY = /^slot:[a-zA-Z0-9_-]{1,40}$/;
const MAX_PORTS = 12;

const bagOf = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;

/** A copy's port snapshot, keeping only well-formed text and image ports. */
export const cleanInstancePorts = (raw: unknown): Port[] =>
  (Array.isArray(raw) ? raw : [])
    .slice(0, MAX_PORTS)
    .map(bagOf)
    .filter(
      (o): o is Record<string, unknown> =>
        o !== null &&
        typeof o.key === "string" &&
        PORT_KEY.test(o.key) &&
        (o.type === "text" || o.type === "image")
    )
    .map((o) => ({
      key: o.key as string,
      label:
        (typeof o.label === "string" ? o.label.trim() : "").slice(0, 40) ||
        "Slot",
      type: o.type as PortType,
    }));

/** The ports a placed copy offers, read off its config. */
export const instancePortsOf = (config: unknown): Port[] =>
  cleanInstancePorts(bagOf(config)?.ports);

/** Whether two port lists say the same thing, so a refresh writes nothing. */
export const samePorts = (a: readonly Port[], b: readonly Port[]): boolean =>
  a.length === b.length &&
  a.every(
    (p, i) =>
      p.key === b[i]?.key && p.label === b[i]?.label && p.type === b[i]?.type
  );

/**
 * What a copy sends down the wire leaving `port`: the value set on it. With
 * no port named (the canvas's single preview), the first port of the type.
 */
export const slotValueOf = (
  config: unknown,
  port?: string,
  type?: PortType
): string | null => {
  const ports = instancePortsOf(config);
  const chosen = port
    ? ports.find((p) => p.key === port)
    : ports.find((p) => !type || p.type === type);
  const propId = chosen ? propIdOfPort(chosen.key) : null;
  const value = propId ? bagOf(bagOf(config)?.props)?.[propId] : undefined;
  return typeof value === "string" && value.trim() ? value : null;
};

/*
 * For agents — the canvas agent in the board, and outside agents through the
 * MCP server — so both place and fill nodes exactly as the board does.
 */

/** The little of a kit node an agent's tools read: its slots and ports. */
export interface AgentKitNode extends NodeComponent {
  id: string;
  name: string;
}

/** A slot found by its id or, more kindly to an agent, by its name. */
export const slotByRef = (
  component: NodeComponent,
  ref: unknown
): SlotProp | null => {
  const wanted = typeof ref === "string" ? ref.trim().toLowerCase() : "";
  const slots = slotsOf(component);
  return (
    slots.find((p) => p.id.toLowerCase() === wanted) ??
    slots.find((p) => p.name.trim().toLowerCase() === wanted) ??
    null
  );
};

const MAX_SLOT_VALUE = 2000;
const HTTPS = /^https:\/\//i;

/**
 * A value an agent may put in a slot, or why not: words for a text slot, an
 * https picture address for a picture or drawing slot.
 */
export const slotValueError = (
  slot: SlotProp,
  value: unknown
): string | null => {
  if (typeof value !== "string") {
    return `${slot.name} takes a string`;
  }
  if (value.length > MAX_SLOT_VALUE) {
    return `${slot.name} takes at most ${MAX_SLOT_VALUE} characters`;
  }
  if (slot.type === "image" && !HTTPS.test(value)) {
    return `${slot.name} takes a picture's https address`;
  }
  return null;
};

/**
 * A placed copy's config: the component, the slot values given (by slot id
 * or name, each checked), and its port snapshot.
 */
export const kitNodeConfig = (
  component: AgentKitNode,
  values: Record<string, unknown> = {}
): Record<string, unknown> => {
  const props: Record<string, string> = {};
  for (const [ref, value] of Object.entries(values)) {
    const slot = slotByRef(component, ref);
    if (!slot) {
      throw new Error(
        `${component.name} has no slot ${ref}. Slots: ${slotsOf(component)
          .map((s) => s.name)
          .join(", ")}`
      );
    }
    const error = slotValueError(slot, value);
    if (error) {
      throw new Error(error);
    }
    props[slot.id] = value as string;
  }
  const ports = nodePortsOf(component);
  return {
    component: component.id,
    props,
    ...(ports.length > 0 ? { ports } : {}),
  };
};

/** A kit node as an agent reads it: what it is, its slots and their ports. */
export const describeKitNode = (
  component: AgentKitNode,
  values: Record<string, unknown> = {}
) => ({
  componentId: component.id,
  name: component.name,
  role: nodeRoleOf(component),
  slots: slotsOf(component).map((slot) => ({
    does: slot.slot,
    id: slot.id,
    name: slot.name,
    port: slot.port ? slotPortKey(slot.id) : null,
    type: slot.type,
    value: typeof values[slot.id] === "string" ? values[slot.id] : null,
  })),
});
