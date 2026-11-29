import { useEffect, useMemo } from "react";
import { toast } from "sonner";
import {
  isNodeRole,
  NODE_ROLE_LABELS,
  NODE_ROLES,
  type NodeRole,
  nodePortsOf,
  nodeRoleOf,
} from "../../../../config/componentNodes.js";
import { useActiveBrand } from "../../../boards/brand/ActiveBrand";
import {
  type BrandComponent,
  newInstance,
} from "../../../boards/components/model";
import { nodeStarter } from "../../../boards/components/nodeStarters";
import { rememberComponents } from "../../../boards/components/store";
import { componentsApi } from "../../../boards/creative/components/componentsApi";
import type { BoardItem } from "../../../types";
import { useKitCanvasComponents } from "../ReviewCanvasComponents";

/** An entry for a kind the brand has no node of yet: made when chosen. */
const STARTER = "starter:";

/** A kit node as the insert palette lists it. */
export interface KitNodeEntry {
  id: string;
  name: string;
  role: NodeRole;
  roleLabel: string;
}

/**
 * The active brand's whiteboard nodes (config/componentNodes.ts), and
 * placing one anywhere on the board.
 *
 * A component was only ever placed inside a frame, from the frame editor. A
 * node is board furniture — a note, a picture, a sketch — so it goes where
 * you are looking, like a sticky note does.
 */
export const useKitNodes = ({
  change,
  dropPoint,
  items,
}: {
  change: (next: BoardItem[]) => void;
  dropPoint: (
    list: BoardItem[],
    width: number,
    height: number
  ) => { x: number; y: number };
  items: BoardItem[];
}) => {
  const kit = useActiveBrand()?.kit ?? null;
  const kitId = kit?.id ?? null;
  const { data: components, mutate } = useKitCanvasComponents(kitId);
  const nodes = useMemo(
    () => (components ?? []).filter((c) => nodeRoleOf(c) !== null),
    [components]
  );
  // Known to the page's store, so a placed node draws at once.
  useEffect(() => rememberComponents(nodes), [nodes]);

  const made: KitNodeEntry[] = nodes.map((c) => {
    const role = nodeRoleOf(c) as NodeRole;
    return { id: c.id, name: c.name, role, roleLabel: NODE_ROLE_LABELS[role] };
  });
  /*
   * Every kind is always offered. One the brand has no node of yet is made
   * from its starter design (nodeStarters.ts) when chosen, so a Drawing is
   * one step away rather than a trip to the brand kit first.
   */
  const starters: KitNodeEntry[] = NODE_ROLES.filter(
    (role) => !made.some((m) => m.role === role)
  ).map((role) => ({
    id: `${STARTER}${role}`,
    name: NODE_ROLE_LABELS[role],
    role,
    roleLabel: NODE_ROLE_LABELS[role],
  }));
  const entries = [...made, ...starters];

  /** The brand's starter node of this kind, saved to the brand. */
  const makeStarter = async (
    role: NodeRole
  ): Promise<BrandComponent | null> => {
    if (!(kit && kitId)) {
      toast.error(
        "Choose a brand in the Brand panel: its nodes are drawn in its look."
      );
      return null;
    }
    try {
      const saved = await componentsApi.save({
        ...nodeStarter(role, kit.resolvedDoc),
        kitId,
      });
      rememberComponents([saved]);
      await mutate((list = []) => [...list, saved], { revalidate: false });
      toast.success(`${NODE_ROLE_LABELS[role]} node added to ${kit.name}`);
      return saved;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make the node");
      return null;
    }
  };

  const place = (component: BrandComponent) => {
    const at = dropPoint(items, component.width, component.height);
    const placed = newInstance(component, at, items);
    // Its ports go with it, so a wire can leave it before anything is typed.
    const ports = nodePortsOf(component);
    change([
      ...items,
      {
        ...placed,
        config: { ...placed.config, ...(ports.length ? { ports } : {}) },
      },
    ]);
  };

  const addKitNode = async (componentId: string) => {
    const role = componentId.slice(STARTER.length);
    if (componentId.startsWith(STARTER) && isNodeRole(role)) {
      const saved = await makeStarter(role);
      if (saved) {
        place(saved);
      }
      return;
    }
    const component = nodes.find((c) => c.id === componentId);
    if (component) {
      place(component);
    }
  };

  return { addKitNode, kitNodes: entries };
};
