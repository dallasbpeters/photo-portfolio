import { useEffect, useMemo } from "react";
import {
  NODE_ROLE_LABELS,
  type NodeRole,
  nodePortsOf,
  nodeRoleOf,
} from "../../../../config/componentNodes.js";
import { useActiveBrand } from "../../../boards/brand/ActiveBrand";
import { newInstance } from "../../../boards/components/model";
import { rememberComponents } from "../../../boards/components/store";
import type { BoardItem } from "../../../types";
import { useKitCanvasComponents } from "../ReviewCanvasComponents";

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
  const kitId = useActiveBrand()?.kit?.id ?? null;
  const { data: components } = useKitCanvasComponents(kitId);
  const nodes = useMemo(
    () => (components ?? []).filter((c) => nodeRoleOf(c) !== null),
    [components]
  );
  // Known to the page's store, so a placed node draws at once.
  useEffect(() => rememberComponents(nodes), [nodes]);

  const entries: KitNodeEntry[] = nodes.map((c) => {
    const role = nodeRoleOf(c) as NodeRole;
    return { id: c.id, name: c.name, role, roleLabel: NODE_ROLE_LABELS[role] };
  });

  const addKitNode = (componentId: string) => {
    const component = nodes.find((c) => c.id === componentId);
    if (!component) {
      return;
    }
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

  return { addKitNode, kitNodes: entries };
};
